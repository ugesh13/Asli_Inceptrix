import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { CheckResponse, SourcesResponse } from "../api/types";
import { AsliError, api, describeError } from "../api/client";
import { sceneBus } from "../scene/bus";
import { scrollToEl, scrollTop } from "../motion/lenis";
import { Notice } from "../ui/Notice";
import { addHistory } from "../ui/history";
import { Result } from "./Result";
import { EXAMPLES, fmtDate, type Lang } from "./labels";

const MAX_CHARS = 4000;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

type Mode = "text" | "image";
type Status = "idle" | "sending" | "done" | "error";

export function Home({ sources, sourcesError, online, motion, wide, lang = "en" }: {
  sources: SourcesResponse | null; sourcesError: boolean; online: boolean; motion: boolean; wide: boolean; lang?: Lang;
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

  // ---- how-it-works: scroll-scrubbed progress for the scene camera (M7) ----
  const scrubbed = motion && wide;
  useEffect(() => {
    if (!scrubbed) { sceneBus.set({ howProgress: -1 }); return; }
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = howRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const inView = r.top < innerHeight && r.bottom > 0;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
      sceneBus.set({ howProgress: inView ? p : -1 });
      setHowStep(p < 0.33 ? 0 : p < 0.66 ? 1 : 2);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    addEventListener("scroll", onScroll, { passive: true });
    read();
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); sceneBus.set({ howProgress: -1 }); };
  }, [scrubbed]);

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

  const submit = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (empty) { setTriedEmpty(true); (mode === "text" ? textRef.current : document.getElementById(ids.file))?.focus(); return; }
    if (disabled || inFlight.current) return; // blocks double taps and duplicate submissions
    inFlight.current = true;
    setStatus("sending");
    setError(null);
    setUpload(mode === "image" ? 0 : null);
    sceneBus.set({ state: "loading", outcomes: [] });
    const ctl = new AbortController();
    abortRef.current = ctl;
    try {
      const res = mode === "text"
        ? await api.checkText(text, consent, ctl.signal)
        : await api.checkImage(file!, consent, (f) => setUpload(f), ctl.signal);
      // The verdict is shown only now, from the server's answer. Never before.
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
  }, [empty, disabled, mode, text, consent, file, motion, ids.file]);

  const again = () => {
    setResult(null);
    setStatus("idle");
    setText("");
    setFile(null);
    setConsent(false);
    sceneBus.set({ state: "idle", outcomes: [] });
    scrollTop();
    window.setTimeout(() => textRef.current?.focus({ preventScroll: true }), motion ? 500 : 0);
  };

  const applyExample = (t: string) => {
    setMode("text"); setText(t); setError(null); setTriedEmpty(false);
    textRef.current?.focus();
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
  const sample = !!(sources && (sources.sebi.is_sample_data || sources.nse.is_sample_data));

  return (
    <>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="grid12">
          <div className="hero-text">
            <h1 id="hero-title">Check the tip before you pay.</h1>
            <p className="lead">Paste a message or upload a screenshot. We check each claim against copies of the SEBI register and NSE's list of shares, and show you the evidence.</p>
            <div className="sources-line small muted" aria-live="polite">
              {sources ? (
                <ul>
                  <li>Checked against SEBI's list of registered firms (our copy from <span className="tnum">{fmtDate(sources.sebi.as_of)}</span>{sources.sebi.is_sample_data ? ", sample data" : ""}).</li>
                  <li>And NSE's list of listed shares (our copy from <span className="tnum">{fmtDate(sources.nse.as_of)}</span>{sources.nse.is_sample_data ? ", sample data" : ""}).</li>
                </ul>
              ) : sourcesError ? <p>Can't reach the checking service right now. You can still try a check.</p> : <p>Loading which lists we check against…</p>}
            </div>
          </div>

          <div className="hero-panel">
            <form className="dock glass" data-testid="input-panel" onSubmit={submit} noValidate aria-label="Check a tip">
              <div className="mode-switch" role="radiogroup" aria-label="How do you want to share the tip?" onKeyDown={onKeyMode}>
                {(["text", "image"] as Mode[]).map((m) => (
                  <button key={m} type="button" role="radio" data-mode={m} aria-checked={mode === m} tabIndex={mode === m ? 0 : -1}
                    onClick={() => { setMode(m); setError(null); }}>
                    {m === "text" ? "Paste text" : "Upload screenshot"}
                  </button>
                ))}
              </div>

              {mode === "text" ? (
                <div className="field">
                  <label htmlFor={ids.text} className="sr-only">The message you were sent</label>
                  <textarea id={ids.text} ref={textRef} className="textarea" value={text} readOnly={status === "sending"}
                    placeholder="Paste the message here, for example: Adviser: … Reg no INA… Buy NSE: …"
                    aria-invalid={tooLong || (triedEmpty && empty)} aria-describedby={`${ids.count} ${ids.err}`}
                    onChange={(e) => { setText(e.target.value); setTriedEmpty(false); if (status === "error") setStatus("idle"); }}
                    onFocus={() => { if (text && status !== "sending" && !result) sceneBus.set({ state: "typing" }); }}
                    onBlur={() => { if (sceneBus.get().state === "typing") sceneBus.set({ state: "idle" }); }}
                    onInput={(e) => { if ((e.target as HTMLTextAreaElement).value && sceneBus.get().state === "idle") sceneBus.set({ state: "typing" }); }}
                    data-lenis-prevent />
                  <span id={ids.count} className={`counter tnum ${tooLong ? "over" : ""}`}>{text.length.toLocaleString("en-IN")} / {MAX_CHARS.toLocaleString("en-IN")}</span>
                  <div className="field-tools">
                    <button type="button" className="btn btn-text" onClick={pasteFromClipboard}>Paste from clipboard</button>
                  </div>
                </div>
              ) : (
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
                      <strong>Choose a screenshot</strong>
                      <span className="small muted">PNG, JPG or WebP, under 5 MB. You can also drop it here.</span>
                    </>
                  )}
                </label>
              )}

              <div id={ids.err} aria-live="polite">
                {tooLong && <Notice tone="coral" title="That's over 4,000 characters.">Paste just the tip, not the whole chat.</Notice>}
                {triedEmpty && empty && <Notice tone="coral" title={mode === "text" ? "Paste the message you were sent first." : "Choose a screenshot first."} />}
                {fileError && <Notice tone="coral" title="We can't use that file.">{fileError}</Notice>}
                {pasteDenied && <Notice tone="amber" title="Your browser blocked reading the clipboard.">That's a browser setting, not a problem with Asli. Long-press or right-click inside the box and choose Paste instead.</Notice>}
              </div>

              <label className="check consent" htmlFor={ids.consent}>
                <input id={ids.consent} type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={status === "sending"} />
                <span>Save this check for 30 days so I can look it up or delete it later. <a href="/privacy" data-link>How we handle data</a></span>
              </label>

              <div className="submit-row">
                <button type="submit" className="btn btn-primary btn-block" aria-disabled={disabled} aria-describedby={reason ? "submit-reason" : undefined}>
                  {status === "sending" ? "Checking…" : "Check this tip"}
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
                  ? upload !== null && upload < 1 ? `Uploading the screenshot: ${Math.round(upload * 100)}%.`
                    : slow ? (mode === "image" ? "Still working. Screenshots take longer to read." : "Still working. Your connection may be slow.") : "Checking each claim against the lists."
                  : reason && reason !== "Paste a message first" && reason !== "Choose a screenshot first" ? reason + "."
                  : "Takes a few seconds. We don't keep your message unless you tick the box."}
              </p>
              {status === "sending" && slow && (
                <button type="button" className="btn btn-text" onClick={() => abortRef.current?.abort()}>Cancel</button>
              )}

              {!online && <Notice tone="amber" icon="offline" live title="You're offline.">Your message is still here. We'll let you check it when you're back online.</Notice>}

              {err && status === "error" && (
                <Notice tone={error?.status === 429 ? "amber" : "coral"} live title={err.title}
                  actions={error?.status === 503 && error.code === "image_reading_unavailable"
                    ? <button type="button" className="btn" onClick={() => { setMode("text"); setError(null); setStatus("idle"); }}>Paste text instead</button>
                    : error?.status !== 429 && error?.status !== 413 && error?.status !== 415
                      ? <button type="button" className="btn" onClick={() => void submit()} aria-disabled={disabled}>Try again</button> : undefined}>
                  {error?.status === 429 ? (retryLeft > 0 ? <>Try again in <span className="tnum">{retryLeft}</span> seconds. Your message is still here.</> : "You can try again now.") : err.body}
                  {error?.details && error.details.length > 0 && <ul>{error.details.map((d, i) => <li key={i}>{d.field}: {d.problem}</li>)}</ul>}
                  {error?.requestId && error.status >= 500 && <span className="small tnum" style={{ display: "block", marginTop: 4 }}>Reference: {error.requestId}</span>}
                </Notice>
              )}

              <div className="examples">
                <span className="small muted">60-second demo — try an example (sample):</span>
                {EXAMPLES.map((ex) => (
                  <button key={ex.label} type="button" className="btn" onClick={() => applyExample(ex.text)} disabled={status === "sending"}>{ex.label}</button>
                ))}
              </div>
              {sample && <p className="small muted">The examples use the prototype's made-up records.</p>}
            </form>
          </div>
        </div>
      </section>

      {result && <Result data={result} headingRef={headingRef} onAgain={again} motion={motion} lang={lang} />}

      <section id="how" ref={howRef} className={`how ${scrubbed ? "" : "static"}`} aria-labelledby="how-title">
        <div className="how-track">
          <div className="how-stage">
            <div className="wrap"><div className="grid12">
              <div className="how-steps">
                <h2 id="how-title">How Asli checks a tip</h2>
                <div className="how-meter" aria-hidden="true">{[0, 1, 2].map((i) => <span key={i} data-on={howStep >= i} />)}</div>
                <div className="how-steps-inner">
                {[
                  ["We read the message.", "Fixed rules pull out registration numbers, share names, phone numbers, emails, UPI IDs and links. If you send a screenshot, a model only copies the text out of it. It never decides the result."],
                  ["We check each claim against its list.", "A registration number is matched against our copy of SEBI's register of intermediaries; a share against NSE's list of listed shares. We say which list we used and how old our copy is."],
                  ["You get a result for every claim.", "Each claim shows what we found, the record itself and what we couldn't check. A warning sign is a reason to stop and verify, not proof of fraud. Records match is not a safety guarantee."],
                ].map(([h, p], i) => (
                  <div key={h} className="how-step" data-active={scrubbed ? String(howStep === i) : "true"}>
                    <h3>{h}</h3><p>{p}</p>
                  </div>
                ))}
                </div>
              </div>
            </div></div>
          </div>
        </div>
      </section>
      <span className="sr-only" aria-live="polite">{status === "done" && result ? `Result: ${result.verdict_label}. ${result.summary}` : ""}</span>
    </>
  );
}
