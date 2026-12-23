import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CheckResponse, SourcesResponse } from "../api/types";
import { AsliError, api, describeError } from "../api/client";
import { sceneBus } from "../scene/bus";
import { scrollToEl } from "../motion/lenis";
import { Notice } from "../ui/Notice";
import { Poster } from "../scene/Poster";
import { SourceChips } from "../App";
import { Faq, FinalCta, Flags, Ledger } from "./Landing";
import { LANDING } from "./landingCopy";
import { addHistory } from "../ui/history";
import { Result } from "./Result";
import { EXAMPLES } from "./labels";
import { STRINGS, type Lang } from "../i18n";

const MAX_CHARS = 4000;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

type Mode = "text" | "image";
type Status = "idle" | "sending" | "done" | "error";

export function Home({ sources, sourcesError, online, motion, scrub, lang = "en" }: {
  sources: SourcesResponse | null; sourcesError: boolean; online: boolean; motion: boolean; scrub: boolean; lang?: Lang;
}) {
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [error, setError] = useState<AsliError | null>(null);
  const [retryLeft, setRetryLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [upload, setUpload] = useState<number | null>(null);
  const [pasteDenied, setPasteDenied] = useState(false);
  const [triedEmpty, setTriedEmpty] = useState(false);
  const [drag, setDrag] = useState(false);
  const inFlight = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const [howStep, setHowStep] = useState(0);
  const [isExampleResult, setIsExampleResult] = useState(false);
  const t = STRINGS[lang], L = LANDING[lang];
  const noImages = sources?.image_reading === false;
  const ids = { text: useId(), count: useId(), err: useId(), consent: useId(), file: useId() };

  const tooLong = text.length > MAX_CHARS;
  const empty = mode === "text" ? text.trim().length === 0 : file === null;
  const blocked = status === "sending" || retryLeft > 0;
  const reason = status === "sending" ? "Checking…" : retryLeft > 0 ? `Try again in ${retryLeft} s`
    : mode === "text" && empty ? "Paste a message first" : mode === "image" && empty ? "Choose a screenshot first"
    : tooLong ? "Make the message shorter" : !online ? "You're offline" : "";
  const disabled = blocked || empty || tooLong || !!fileError || !online;

  // ---- 429 countdown from the server's Retry-After (a real timer, not a sales countdown) ----
  useEffect(() => {
    if (retryLeft <= 0) return;
    const t = window.setTimeout(() => setRetryLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [retryLeft]);

  // ---- elapsed time while sending: drives the honest "still working" text ----
  useEffect(() => {
    if (status !== "sending") { setElapsed(0); return; }
    const start = Date.now();
    const t = window.setInterval(() => setElapsed(Date.now() - start), 500);
    return () => clearInterval(t);
  }, [status]);

  // ---- file preview URL lifecycle ----
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ---- how-it-works: which of the three steps the scroll has reached (the 3D reads the scroll itself) ----
  useEffect(() => {
    if (!scrub) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = howRef.current?.getBoundingClientRect();
      if (!r) return;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      setHowStep(p < 0.3 ? 0 : p < 0.66 ? 1 : 2);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    addEventListener("scroll", onScroll, { passive: true });
    read();
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [scrub]);
  const goStep = (i: number) => {
    const el = howRef.current; if (!el) return;
    if (!scrub) { scrollToEl(el.querySelectorAll(".how-step")[i], motion); return; }
    window.scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * [0.08, 0.5, 0.9][i], behavior: motion ? "smooth" : "auto" });
  };

  const pickFile = (f: File | null | undefined) => {
    setError(null);
    if (!f) return;
    if (!TYPES.includes(f.type)) { setFile(null); setFileError("That file isn't a PNG, JPG or WebP. Choose a screenshot in one of those formats."); return; }
    if (f.size > MAX_BYTES) { setFile(null); setFileError("That file is over 5 MB. Crop the screenshot or take a smaller one."); return; }
    setFileError(null);
    setFile(f);
  };

  const pasteFromClipboard = async () => {
    setPasteDenied(false);
    try {
      const t = await navigator.clipboard.readText();
      setText(t.slice(0, MAX_CHARS + 500));
      textRef.current?.focus();
    } catch {
      setPasteDenied(true);
    }
  };

  const runCheck = useCallback(async (overrideText?: string, fromExample = false) => {
    const activeText = overrideText ?? text;
    const isEmptyNow = overrideText === undefined ? empty : activeText.trim().length === 0;
    if (isEmptyNow) { setTriedEmpty(true); (mode === "text" ? textRef.current : document.getElementById(ids.file))?.focus(); return; }
    if ((overrideText === undefined && disabled) || inFlight.current || blocked || !online) return;
    inFlight.current = true;
    setStatus("sending");
    setError(null);
    setIsExampleResult(fromExample);
    setUpload(overrideText === undefined && mode === "image" ? 0 : null);
    sceneBus.set({ state: "loading", outcomes: [] });
    const ctl = new AbortController();
    abortRef.current = ctl;
    try {
      const res = overrideText !== undefined || mode === "text"
        ? await api.checkText(activeText, consent, ctl.signal)
        : await api.checkImage(file!, consent, (f) => setUpload(f), ctl.signal);
      if (res.stored) {
        addHistory({
          check_id: res.stored.check_id,
          access_token: res.stored.access_token,
          verdict_label: res.verdict_label,
          created_at: new Date().toISOString(),
          expires_at: res.stored.expires_at,
        });
      }
      setResult(res);
      setStatus("done");
      sceneBus.set({ state: "result", outcomes: res.results.map((r) => r.outcome) });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const sec = document.getElementById("result");
        if (sec) scrollToEl(sec, motion);
        headingRef.current?.focus({ preventScroll: true });
      }));
    } catch (err) {
      const ae = err instanceof AsliError ? err : new AsliError("network", "Couldn't reach the checking service.");
      if (ae.kind === "aborted") { setStatus("idle"); sceneBus.set({ state: "idle" }); }
      else {
        setError(ae);
        setStatus("error");
        if (ae.status === 429) setRetryLeft(Math.max(1, ae.retryAfter || 30));
        sceneBus.set({ state: "error" });
        window.setTimeout(() => sceneBus.set({ state: "idle" }), 450);
      }
    } finally {
      inFlight.current = false;
      abortRef.current = null;
      setUpload(null);
    }
  }, [empty, disabled, blocked, online, mode, text, consent, file, motion, ids.file]);

  const submit = useCallback((e?: React.FormEvent) => {
    e?.preventDefault();
    void runCheck(undefined, false);
  }, [runCheck]);

  const again = () => {
    setResult(null);
    setStatus("idle");
    setText("");
    setFile(null);
    setConsent(false);
    setIsExampleResult(false);
    sceneBus.set({ state: "idle", outcomes: [] });
    goChecker(); window.setTimeout(() => textRef.current?.focus({ preventScroll: true }), motion ? 500 : 0);
  };

  const goChecker = () => { const el = document.getElementById("checker"); if (el) scrollToEl(el, motion); };
  const runExample = (exText: string) => {
    setMode("text"); setText(exText); setError(null); setTriedEmpty(false);
    void runCheck(exText, true);
  };

  const onKeyMode = (e: React.KeyboardEvent) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      const next = mode === "text" ? "image" : "text";
      setMode(next);
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-mode="${next}"]`)?.focus());
    }
  };

  const err = error ? describeError(error) : null;
  const slow = status === "sending" && elapsed > 4000;

  return (
    <>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-text">
          <h1 id="hero-title">{L.heroA}<br />{L.heroB}</h1>
          <p className="lead">{t.heroLead}</p>
          <div className="hero-cta">
            <a href="/#checker" data-link className="btn btn-primary btn-xl">{L.ctaCheck}</a>
            <a href="/#how" data-link className="btn btn-glass btn-xl">{L.ctaHow}</a>
          </div>
          <SourceChips sources={sources} failed={sourcesError} lang={lang} />
        </div>
        <div className="hero-visual" data-stage="hero"><Poster /></div>
      </section>

      <section id="checker" className="section wrap checker" aria-labelledby="checker-title">
        <div className="grid12">
          <div className="checker-side">
            <h2 id="checker-title">{L.checkerTitle}</h2>
            <p className="section-lead">{L.checkerLead}</p>
            <h3 className="ex-title">{L.examplesTitle}</h3>
            <div className="examples-list">
              {EXAMPLES.map((ex) => (
                <button key={ex.id} type="button" className="ex slab tilt" data-tilt="5" onClick={() => runExample(ex.text)} disabled={status === "sending"}>
                  <span className="sr-only">{lang === "hi" ? ex.labelHi : ex.label}. </span>
                  <q>{ex.text}</q>
                  <span className="small muted">{lang === "hi" ? ex.expectedHi : ex.expected}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="checker-panel">
          <form className={`dock glass ${status === "sending" ? "is-checking" : ""}`} data-testid="input-panel" onSubmit={submit} noValidate aria-label="Check a tip">
              <div className="mode-switch" role="radiogroup" aria-label={t.modeGroup} onKeyDown={onKeyMode}>
                {(["text", "image"] as Mode[]).map((m) => (
                  <button key={m} type="button" role="radio" data-mode={m} aria-checked={mode === m} tabIndex={mode === m ? 0 : -1}
                    onClick={() => { setMode(m); setError(null); }}>
                    {m === "text" ? t.modeText : t.modeImage}
                  </button>
                ))}
              </div>
  
              {mode === "text" ? (
                <div className="field">
                  <label htmlFor={ids.text} className="sr-only">The message you were sent</label>
                  <textarea id={ids.text} ref={textRef} className="textarea" value={text} readOnly={status === "sending"}
                    placeholder={t.textareaPlaceholder}
                    aria-invalid={tooLong || (triedEmpty && empty)} aria-describedby={`${ids.count} ${ids.err}`}
                    onChange={(e) => { setText(e.target.value); setTriedEmpty(false); if (status === "error") setStatus("idle"); }}
                    onFocus={() => { if (text && status !== "sending" && !result) sceneBus.set({ state: "typing" }); }}
                    onBlur={() => { if (sceneBus.get().state === "typing") sceneBus.set({ state: "idle" }); }}
                    onInput={(e) => { if ((e.target as HTMLTextAreaElement).value && sceneBus.get().state === "idle") sceneBus.set({ state: "typing" }); }}
                    data-lenis-prevent />
                  <span id={ids.count} className={`counter tnum ${tooLong ? "over" : ""}`}>{text.length.toLocaleString("en-IN")} / {MAX_CHARS.toLocaleString("en-IN")}</span>
                  <div className="field-tools">
                    <button type="button" className="btn btn-text" onClick={pasteFromClipboard}>{t.pasteBtn}</button>
                  </div>
                </div>
              ) : (
                <>
                  {noImages && <Notice tone="amber">{L.screenshotsOff}</Notice>}
                  <label className={`drop ${drag ? "drag" : ""}`} htmlFor={ids.file}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files[0]); }}>
                    <input id={ids.file} type="file" accept="image/png,image/jpeg,image/webp" aria-describedby={ids.err}
                      onChange={(e) => pickFile(e.target.files?.[0])} disabled={status === "sending"} />
                    {file && preview ? (
                      <span className="drop-file">
                        <img src={preview} alt="Screenshot you chose" />
                        <span><strong style={{ wordBreak: "break-all" }}>{file.name}</strong><br /><span className="small muted tnum">{(file.size / 1024 / 1024).toFixed(2)} MB. Tap to choose a different one.</span></span>
                      </span>
                    ) : (
                      <>
                        <strong>{t.chooseScreenshot}</strong>
                        <span className="small muted">{t.screenshotHint}</span>
                      </>
                    )}
                  </label>
                  <p className="small muted upload-privacy" role="note">
                    {t.screenshotPrivacy}{" "}
                    <a href="/privacy" data-link>{t.privacyLink}</a>
                  </p>
                </>
              )}
  
              <div id={ids.err} aria-live="polite">
                {tooLong && <Notice tone="coral" title={t.tooLongTitle}>{t.tooLongBody}</Notice>}
                {triedEmpty && empty && <Notice tone="coral" title={mode === "text" ? t.emptyText : t.emptyImage} />}
                {fileError && <Notice tone="coral" title={t.badFileTitle}>{fileError}</Notice>}
                {pasteDenied && <Notice tone="amber" title={t.pasteDeniedTitle}>{t.pasteDeniedBody}</Notice>}
              </div>
  
              <label className="check consent" htmlFor={ids.consent}>
                <input id={ids.consent} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={status === "sending"} />
                <span>{t.consentLabel} <a href="/privacy" data-link>{t.privacyLink}</a></span>
              </label>
  
              <div className="submit-row">
                <button type="submit" className="btn btn-primary btn-block" aria-disabled={disabled} aria-describedby={reason ? "submit-reason" : undefined}>
                  {status === "sending" ? t.submitBusy : t.submitIdle}
                </button>
                {status === "sending" && (
                  <div style={{ marginTop: 8 }}>
                    <div className={`progress ${upload === null || upload >= 1 ? "indeterminate" : ""}`} role="progressbar" aria-label="Checking"
                      {...(upload !== null && upload < 1 ? { "aria-valuenow": Math.round(upload * 100), "aria-valuemin": 0, "aria-valuemax": 100 } : {})}>
                      <span style={upload !== null && upload < 1 ? { transform: `scaleX(${upload})` } : undefined} />
                    </div>
                  </div>
                )}
              </div>
              <p id="submit-reason" className="hint small muted" aria-live="polite">
                {status === "sending"
                  ? upload !== null && upload < 1 ? `${t.uploadLine}: ${Math.round(upload * 100)}%.`
                    : slow ? t.slowLine : t.checkingLine
                  : reason && reason !== "Paste a message first" && reason !== "Choose a screenshot first" ? reason + "."
                  : t.submitHint}
              </p>
              {status === "sending" && slow && (
                <button type="button" className="btn btn-text" onClick={() => abortRef.current?.abort()}>{t.cancelBtn}</button>
              )}
  
              {!online && <Notice tone="amber" icon="offline" live title={t.offlineTitle}>{t.offlineBody}</Notice>}
  
              {err && status === "error" && (
                <Notice tone={error?.status === 429 ? "amber" : "coral"} live title={err.title}
                  actions={error?.status === 503 && error.code === "image_reading_unavailable"
                    ? <button type="button" className="btn" onClick={() => { setMode("text"); setError(null); setStatus("idle"); }}>{t.pasteInsteadBtn}</button>
                    : error?.status !== 429 && error?.status !== 413 && error?.status !== 415
                      ? <button type="button" className="btn" onClick={() => void submit()} aria-disabled={disabled}>{t.retryBtn}</button> : undefined}>
                  {error?.status === 429 ? (retryLeft > 0 ? <>Try again in <span className="tnum">{retryLeft}</span> seconds. Your message is still here.</> : "You can try again now.") : err.body}
                  {error?.details && error.details.length > 0 && <ul>{error.details.map((d, i) => <li key={i}>{d.field}: {d.problem}</li>)}</ul>}
                  {error?.requestId && error.status >= 500 && <span className="small tnum" style={{ display: "block", marginTop: 4 }}>Reference: {error.requestId}</span>}
                </Notice>
              )}
  
            </form>
          </div>
        </div>
      </section>

      {result && <Result data={result} headingRef={headingRef} onAgain={again} motion={motion} lang={lang} isExample={isExampleResult} />}

      <section id="how" ref={howRef} className={`how ${scrub ? "" : "static"}`} aria-labelledby="how-title">
        <div className="how-stage">
          <div className="how-grid wrap">
            <div className="how-panel">
              <h2 id="how-title">{t.howTitle}</h2>
              <ol className="how-steps">
                {t.howSteps.map((s, i) => (
                  <li key={s.id} className="how-step" data-active={!scrub || howStep === i} aria-current={scrub && howStep === i ? "step" : undefined}>
                    <button type="button" onClick={() => goStep(i)}>{s.h}</button>
                    <div className="how-body"><p>{s.p}</p></div>
                  </li>
                ))}
              </ol>
              <button type="button" className="btn btn-primary" onClick={() => runExample(EXAMPLES[0].text)}>{t.howTryExample}</button>
            </div>
            <div className="how-visual" data-stage="how"><Poster uv /></div>
          </div>
        </div>
      </section>

      <Ledger lang={lang} />
      <Flags lang={lang} />
      <Faq lang={lang} />
      <FinalCta lang={lang} label={L.ctaCheck} onGo={() => { goChecker(); setTimeout(() => textRef.current?.focus({ preventScroll: true }), motion ? 700 : 0); }} />
      <span className="sr-only" aria-live="polite">{status === "done" && result ? `Result: ${result.verdict_label}. ${result.summary}` : ""}</span>
    </>
  );
}
