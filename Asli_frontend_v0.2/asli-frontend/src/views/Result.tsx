import { useEffect, useMemo, useState } from "react";
import type { CheckResponse, UpiSignal, WordingFlag } from "../api/types";
import { inLang } from "../api/hindi";
import { LINKS } from "../config";
import { useText } from "../env";
import type { Strings } from "../i18n";
import { scrollToEl } from "../motion/lenis";
import { motionAllowed } from "../motion/prefs";
import { useCopy } from "../ui/CopyButton";
import { Icon } from "../ui/Icon";
import { Ext } from "../ui/Links";
import { Notice } from "../ui/Notice";
import { ClaimRow } from "./ClaimRow";
import { SavedCard } from "./SavedCard";
import { TONE, fmtDate, headTone, headline } from "./labels";
import { markUp, shorten } from "./marks";
import { shareText } from "./share";
import type { Check } from "./useCheck";

const LONG = 700; // characters of the message shown before "Show the whole message"

/** The advice that fits: "look the number up" makes no sense when the message gave no number. */
function stepsFor(res: CheckResponse, S: Strings) {
  const hasNumber = res.results.some((r) => r.claim_type === "sebi_registration");
  if (hasNumber) return S.next[res.verdict];
  return res.verdict === "warning_sign" ? [S.next.warning_sign[0], ...S.next.cant_confirm.slice(0, 2)] : S.next.cant_confirm;
}

/** The person's own message under UV light: what we checked is boxed, and each box leads to its result. */
function Reading({ message, res, hot, setHot }: { message: string; res: CheckResponse; hot: number | null; setHot: (i: number | null) => void }) {
  const { S } = useText();
  const [whole, setWhole] = useState(false);
  const pieces = useMemo(() => markUp(message, res), [message, res]);
  const start = useMemo(() => shorten(pieces, LONG), [pieces]);
  if (!pieces.some((p) => p.claim !== undefined)) return null;
  const open = (id: string) => { const row = document.getElementById(id); if (!row) return; scrollToEl(row, motionAllowed()); row.querySelector<HTMLElement>("h4, h3")?.focus({ preventScroll: true }); };
  return (
    <section className="reading" aria-labelledby="read-title">
      <h3 id="read-title">{S.readTitle}</h3>
      <p className="reading-hint">{S.readHint}</p>
      <p className="reading-text">
        {(whole ? pieces : start).map((p, i) => {
          if (p.claim === undefined) return <span key={i}>{p.text}</span>;
          const n = p.claim, claim = typeof n === "number" ? n : null, word = claim === null && n !== "upi";
          const tone = word ? "warning" : p.outcome ? TONE[p.outcome] : "note";
          return (
            <button key={i} type="button" className={`mark tone-${tone} ${n === hot ? "is-hot" : ""}`} onClick={() => open(claim === null ? String(n) : `claim-${n}`)}
              onPointerEnter={() => setHot(claim)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(claim)} onBlur={() => setHot(null)}>
              <Icon name={tone === "note" ? "rupee" : tone} size={18} /><span className="sr-only">{word ? S.wordingMark : p.outcome ? S.outcomeWord[p.outcome] : S.upiTitle}: </span>{p.text}
            </button>
          );
        })}
      </p>
      {start !== pieces && <button type="button" className="btn btn-text" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? S.readLess : S.readMore}</button>}
    </section>
  );
}

/** Common scam phrases in the message. They lead the page, but never change what the records say. */
function Wording({ flags }: { flags: WordingFlag[] }) {
  const { lang, S } = useText();
  return (
    <section className="sheet wording" aria-labelledby="wording-title">
      <h3 id="wording-title"><Icon name="warning" size={26} />{S.wordingTitle(flags.length)}</h3>
      <p>{S.wordingNote}</p>
      <ol>{flags.map((f, i) => (
        <li key={f.kind} id={`word-${i}`}>
          <h4 tabIndex={-1}>{f.phrases.map((p) => <q key={p}>{p}</q>)}</h4>
          <p>{inLang(f.reason, lang)}</p>
        </li>
      ))}</ol>
    </section>
  );
}

function Upi({ signals }: { signals: UpiSignal[] }) {
  const { lang, S } = useText();
  return (
    <section id="upi" className="sheet upi" aria-labelledby="upi-title">
      <h3 id="upi-title" tabIndex={-1}><Icon name="rupee" size={22} />{S.upiTitle}</h3>
      {signals.map((u) => <div key={u.upi_id}><p className="upi-id">{u.upi_id}</p><p>{inLang(u.note, lang)}</p></div>)}
      <Ext href={LINKS.sebiCheck} className="btn">{S.upiCheckBtn}</Ext>
    </section>
  );
}

function Actions({ res, at, onAgain }: { res: CheckResponse; at: string; onAgain: () => void }) {
  const { lang, S } = useText();
  const { state, copy } = useCopy();
  const [canShare, setCanShare] = useState(false);
  const [image, setImage] = useState<"done" | "failed" | null>(null);
  useEffect(() => setCanShare(typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches), []);
  const text = shareText(res, lang, location.origin, at);
  const share = async () => {
    if (canShare) { try { await navigator.share({ text }); return; } catch (e) { if ((e as DOMException).name === "AbortError") return; } }
    await copy(text);
  };
  const saveImage = async () => {
    setImage(null);
    try { await (await import("../ui/ProofCard")).saveProofCard(res, lang, at); setImage("done"); } catch { setImage("failed"); }
  };
  return (
    <div className="actions">
      <button type="button" className="btn btn-primary btn-block" onClick={onAgain}>{S.checkAnother}</button>
      <button type="button" className={`btn ${state}`} onClick={() => void share()}><Icon name={state === "copied" ? "tick" : canShare ? "share" : "copy"} />{state === "copied" ? S.copied : canShare ? S.shareBtn : S.copyResultBtn}</button>
      <button type="button" className="btn" onClick={() => void saveImage()}><Icon name="image" />{S.imageBtn}</button>
      <button type="button" className="btn" onClick={() => window.print()}><Icon name="print" />{S.printBtn}</button>
      <p className="small muted" role="status">{state === "copied" ? S.copyResultDone : image === "done" ? S.imageDone : image === "failed" ? S.imageFailed : ""}</p>
      {state === "failed" && <label className="copy-self"><span className="small">{S.copyFailed}</span><textarea readOnly rows={5} value={text} onFocus={(e) => e.target.select()} /></label>}
    </div>
  );
}

export function Result({ c }: { c: Check }) {
  const { lang, S } = useText();
  const [hot, setHot] = useState<number | null>(null);

  // On paper there is nothing to click, so every "Evidence and limits" is opened first.
  useEffect(() => {
    const opened: HTMLDetailsElement[] = [];
    const before = () => document.querySelectorAll<HTMLDetailsElement>("#result details:not([open])").forEach((d) => { d.open = true; opened.push(d); });
    const after = () => opened.splice(0).forEach((d) => { d.open = false; });
    addEventListener("beforeprint", before); addEventListener("afterprint", after);
    return () => { removeEventListener("beforeprint", before); removeEventListener("afterprint", after); };
  }, []);

  if (!c.done) return null;
  const { res, message, example, at } = c.done;
  const say = (s: string) => inLang(s, lang), upi = res.upi_signals ?? [], wording = res.wording ?? [], worded = wording.length > 0, tone = headTone(res.verdict, worded);
  return (
    <section id="result" className={`result wrap tone-${tone} ${worded ? "worded" : ""}`} aria-labelledby="verdict-heading">
      <div className="verdict" key={at}>
        <div className="result-seal" data-stage="result" aria-hidden="true"><i className="seal-css"><Icon name={tone} size={56} /></i></div>
        <div className="verdict-text">
          <p className="print-only"><span>{S.shareHead(fmtDate(at, lang))}</span><span>{location.host}</span></p>
          {example && <p className="example-tag">{S.exampleTag}</p>}
          <h2 id="verdict-heading" tabIndex={-1}>{headline(res.verdict, worded, S)}</h2>
          <p className="verdict-summary">{say(res.summary)}</p>
          {res.contradictions?.map((x) => <p key={x} className="finding">{say(x)}</p>)}
          {!worded && res.results.some((r) => r.outcome === "match") && <p className="safety-line">{S.safetyLine}</p>}
        </div>
        {res.data_notice && <Notice tone="amber" title={S.dataTitle}>{say(res.data_notice)}</Notice>}
      </div>

      <div className="result-side">
        <section className="next" aria-labelledby="next-title">
          <h3 id="next-title">{S.nextTitle}</h3>
          <ol>{stepsFor(res, S).map((s) => <li key={s.text}><span>{s.text}</span>{s.link && <Ext href={LINKS[s.link]}>{S.link[s.link]}</Ext>}</li>)}</ol>
          <p className="paid"><strong>{S.paidTitle}</strong> {S.paidBody} <Ext href={LINKS.helpline}>{S.paidCall}</Ext></p>
        </section>
        {res.save_failed && <Notice tone="amber" title={S.saveFailedTitle}>{S.saveFailedBody}</Notice>}
        {res.stored && <SavedCard key={res.stored.check_id} info={res.stored} done={c.done} c={c} />}
        <Actions res={res} at={at} onAgain={c.again} />
      </div>

      <div className="result-main">
        {message !== null && <Reading key={at} message={message} res={res} hot={hot} setHot={setHot} />}
        {wording.length > 0 && <Wording flags={wording} />}
        {res.results.length > 0 ? (
          <section className="sheet claims" aria-labelledby="claims-title">
            <h3 id="claims-title">{S.claimsTitle}</h3>
            <ol>{res.results.map((r, i) => <ClaimRow key={i} id={`claim-${i}`} r={r} hot={hot === i} onHot={(on) => setHot(on ? i : null)} />)}</ol>
          </section>
        ) : (
          <section className="sheet nothing-found" aria-labelledby="empty-title">
            <h3 id="empty-title">{S.emptyTitle}</h3>
            <p>{S.emptyLead}</p>
            <ul>{S.emptyList.map((x) => <li key={x}>{x}</li>)}</ul>
            <p>{S.emptyNote}</p>
            <p><a href="/#signs" data-link>{S.emptySigns}</a></p>
          </section>
        )}
        {upi.length > 0 && <Upi signals={upi} />}
      </div>

      <div className="result-more">
        <h3>{S.notCheckedTitle}</h3>
        <ul>{res.not_checked.map((n) => <li key={n}>{say(n)}</li>)}</ul>
        <p className="disclaimer small muted">{say(res.disclaimer)}</p>
      </div>
    </section>
  );
}
