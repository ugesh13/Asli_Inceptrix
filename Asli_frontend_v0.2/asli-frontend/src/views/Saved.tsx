import { useEffect, useRef, useState } from "react";
import type { StoredCheck } from "../api/types";
import { api, asError, errorText, type AsliError } from "../api/client";
import { inLang } from "../api/hindi";
import { useText } from "../env";
import { scrollToEl } from "../motion/lenis";
import { motionAllowed } from "../motion/prefs";
import { Icon } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { loadHistory, removeHistory, type SavedEntry } from "../ui/history";
import { CLAIM_ICON } from "./evidence";
import { TONE, fmtDate, headTone, headline, realBut } from "./labels";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** What our server kept: the verdict and the claims. Never the message or the contact details in it. */
function Found({ check, token, onDeleted }: { check: StoredCheck; token: string; onDeleted: () => void }) {
  const { lang, S } = useText();
  const [step, setStep] = useState<"look" | "ask" | "sending">("look");
  const [problem, setProblem] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), keep = useRef<HTMLButtonElement>(null);
  const { verdict, results } = check.stored, worded = !!check.stored.wording_warning, tone = headTone(verdict, worded), real = worded ? realBut(results) : null;

  useEffect(() => { const h = heading.current!; scrollToEl(h.closest("section")!, motionAllowed()); h.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (step === "ask") keep.current?.focus(); }, [step]);

  const remove = async () => {
    if (step === "sending") return;
    setStep("sending"); setProblem(null);
    try { await api.deleteCheck(check.check_id, token); onDeleted(); }
    catch (e) { const t = errorText(asError(e), S); setStep("look"); setProblem(`${t.title} ${S.notDeleted} ${t.body}`.trim()); }
  };

  return (
    <section className={`sheet saved-result tone-${tone} ${worded ? "worded" : ""}`} aria-labelledby="found-title">
      <h2 id="found-title" ref={heading} tabIndex={-1}><Icon name={tone} size={36} />{headline(verdict, worded, S)}</h2>
      {real && <p className="safety-line">{inLang(real, lang)}</p>}
      <p>{S.savedFoundDates(fmtDate(check.created_at, lang), fmtDate(check.expires_at, lang))}</p>
      {!worded && results.some((r) => r.outcome === "match") && <p className="safety-line">{S.safetyLine}</p>}
      {results.length === 0 ? <p>{S.savedNoClaims}</p> : (
        <ol className="found-claims">
          {results.map((r, i) => (
            <li key={i} className={`tone-${TONE[r.outcome]}`}>
              <Icon name={CLAIM_ICON[r.claim_type]} size={22} />
              <div><p className="small muted">{S.claimType[r.claim_type]}</p><p className="claimed">{r.claim_type === "contact_details" ? S.savedContactNote : r.claimed}</p></div>
              <p className="outcome"><Icon name={TONE[r.outcome]} />{S.outcomeWord[r.outcome]}</p>
            </li>
          ))}
        </ol>
      )}
      {problem && <Notice tone="coral" live title={S.deleteFailedTitle}>{problem}</Notice>}
      {step === "look"
        ? <button type="button" className="btn btn-danger" onClick={() => setStep("ask")}><Icon name="trash" />{S.savedDeleteThis}</button>
        : (
          <div className="confirm" role="group" aria-labelledby="confirm-title">
            <p id="confirm-title"><strong>{S.savedConfirmTitle}</strong></p>
            <div className="btn-row">
              <button type="button" className="btn btn-danger" onClick={() => void remove()} aria-disabled={step === "sending"}>{step === "sending" ? S.savedDeleting : S.savedConfirmYes}</button>
              <button type="button" ref={keep} className="btn" onClick={() => setStep("look")} disabled={step === "sending"}>{S.savedConfirmNo}</button>
            </div>
          </div>
        )}
    </section>
  );
}

/** Checks this browser was asked to remember. */
function OnThisDevice({ list, busy, onOpen, onForget }: { list: SavedEntry[]; busy: boolean; onOpen: (e: SavedEntry) => void; onForget: (e: SavedEntry) => void }) {
  const { lang, S } = useText();
  return (
    <section className="device" aria-labelledby="device-title">
      <h2 id="device-title">{S.savedHistoryTitle}</h2>
      {list.length === 0 ? <p className="muted">{S.savedHistoryEmpty}</p> : (
        <>
          <ul>
            {list.map((e) => {
              const tone = headTone(e.verdict, !!e.worded), head = headline(e.verdict, !!e.worded, S), which = `${head}, ${fmtDate(e.created_at, lang)}`;
              return (
                <li key={e.check_id} className={`tone-${tone}`}>
                  <div><p className="outcome"><Icon name={tone} />{head}</p>
                    <p className="small muted">{fmtDate(e.created_at, lang)}, {S.savedUntil(fmtDate(e.expires_at, lang))}</p></div>
                  <div className="btn-row">
                    <button type="button" className="btn" onClick={() => onOpen(e)} disabled={busy} aria-label={`${S.savedViewBtn}: ${which}`}>{S.savedViewBtn}</button>
                    <button type="button" className="btn btn-text" onClick={() => onForget(e)} aria-label={`${S.savedForgetBtn}: ${which}`}>{S.savedForgetBtn}</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="small muted">{S.savedHistoryNote}</p>
        </>
      )}
    </section>
  );
}

export function Saved({ online }: { online: boolean }) {
  const { S } = useText();
  const [id, setId] = useState("");
  const [token, setToken] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<"id" | "token" | null>(null);
  const [error, setError] = useState<AsliError | null>(null);
  const [found, setFound] = useState<{ check: StoredCheck; token: string } | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [list, setList] = useState<SavedEntry[]>([]);
  // After mount: the HTML made at build time can't know this list, nor what was typed before this code had loaded.
  useEffect(() => {
    setList(loadHistory());
    const typed = (field: string) => (document.getElementById(field) as HTMLInputElement).value;
    setId(typed("saved-id")); setToken(typed("saved-token"));
  }, []);

  const clear = () => { setWrong(null); setError(null); setFound(null); setDeleted(false); };
  const open = async (checkId: string, accessToken: string) => {
    if (busy) return;
    clear(); setBusy(true);
    try { setFound({ check: await api.getCheck(checkId, accessToken), token: accessToken }); }
    catch (e) { setError(asError(e)); }
    finally { setBusy(false); }
  };
  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !online) return;
    const cid = id.trim().toLowerCase(), tok = token.trim();
    const bad = !UUID.test(cid) ? "id" : !tok ? "token" : null;
    if (bad) { clear(); setWrong(bad); document.getElementById(bad === "id" ? "saved-id" : "saved-token")?.focus(); return; }
    void open(cid, tok);
  };

  const missing = error?.status === 404;
  const text = error && !missing ? errorText(error, S) : null;
  return (
    <div className="page wrap saved">
      <div className="page-head"><h1 id="saved-title">{S.savedLookupTitle}</h1><p className="section-lead">{S.savedLookupIntro}</p></div>
      <form className="sheet lookup" onSubmit={lookup} noValidate aria-labelledby="saved-title">
        <div>
          <label className="label" htmlFor="saved-id">{S.savedIdLabel}</label>
          <input id="saved-id" className="input-text tnum" value={id} onChange={(e) => { setId(e.target.value); setWrong(null); }} autoComplete="off" autoCapitalize="none" spellCheck={false}
            aria-invalid={wrong === "id"} aria-describedby={wrong === "id" ? "saved-wrong" : undefined} />
        </div>
        <div>
          <label className="label" htmlFor="saved-token">{S.savedTokenLabel}</label>
          <div className="token-field">
            <input id="saved-token" className="input-text" type={show ? "text" : "password"} value={token} onChange={(e) => { setToken(e.target.value); setWrong(null); }} autoComplete="off" autoCapitalize="none" spellCheck={false}
              aria-invalid={wrong === "token"} aria-describedby={wrong === "token" ? "saved-wrong" : undefined} />
            <button type="button" className="btn" onClick={() => setShow(!show)} aria-pressed={show}>{show ? S.savedHide : S.savedShow}</button>
          </div>
        </div>
        <div id="saved-wrong" aria-live="polite">{wrong && <Notice tone="coral">{wrong === "id" ? S.savedBadId : S.savedNoToken}</Notice>}</div>
        <button type="submit" className="btn btn-primary btn-block" aria-disabled={busy || !online}>{busy ? S.savedLookupBusy : S.savedLookupBtn}</button>
        {!online && <Notice tone="amber" icon="offline" live title={S.errors.offline.title}>{S.errors.offline.body}</Notice>}
        {missing && <Notice tone="amber" live title={S.savedNotFoundTitle}>{S.savedNotFoundBody}</Notice>}
        {text && <Notice tone={error!.status === 429 ? "amber" : "coral"} live title={text.title}><p>{text.body}</p>{error!.requestId && error!.status >= 500 && <p className="small tnum">{S.reference}: {error!.requestId}</p>}</Notice>}
        {deleted && <Notice tone="info" icon="tick" live title={S.savedGone} />}
      </form>
      <OnThisDevice list={list} busy={busy || !online} onOpen={(e) => void open(e.check_id, e.access_token)} onForget={(e) => { removeHistory(e.check_id); setList(loadHistory()); }} />
      {found && <Found key={found.check.check_id} {...found} onDeleted={() => { removeHistory(found.check.check_id); setList(loadHistory()); setFound(null); setDeleted(true); }} />}
    </div>
  );
}
