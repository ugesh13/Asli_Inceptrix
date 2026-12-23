import { startTransition, useEffect, useOptimistic, useState } from "react";
import type { StoredCheck } from "../api/types";
import { AsliError, api, describeError } from "../api/client";
import { Notice } from "../ui/Notice";
import { Icon } from "../ui/Icon";
import { loadHistory, removeHistory, type SavedEntry } from "../ui/history";
import { CLAIM_TYPE, OUTCOME_CLASS, OUTCOME_WORD, VERDICT_CLASS, fmtDate } from "./labels";
import { STRINGS, type Lang } from "../i18n";

const LABEL = { records_match: "Records match", warning_sign: "Warning sign", cant_confirm: "Can't confirm" } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function Saved({ online, lang = "en" }: { online: boolean; lang?: Lang }) {
  const t = STRINGS[lang];
  const [id, setId] = useState("");
  const [token, setToken] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<StoredCheck | null>(null);
  const [error, setError] = useState<AsliError | null>(null);
  const [idError, setIdError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [optimisticDeleted, setOptimisticDeleted] = useOptimistic(deleted);
  const [delError, setDelError] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedEntry[]>([]);
  useEffect(() => { setHistory(loadHistory()); }, []); // after mount: the prerendered page has no history

  const loadEntry = async (entry: SavedEntry) => {
    setId(entry.check_id);
    setToken(entry.access_token);
    setIdError(null); setBusy(true); setError(null); setFound(null); setDeleted(false); setDelError(null);
    try { setFound(await api.getCheck(entry.check_id, entry.access_token)); }
    catch (err) { setError(err instanceof AsliError ? err : new AsliError("network", "")); }
    finally { setBusy(false); }
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cid = id.trim().toLowerCase();
    if (!UUID.test(cid)) { setIdError("That doesn't look like a check ID. It's 36 characters with dashes, like 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed."); return; }
    if (!token.trim()) { setIdError("Paste the access token you saved with the check."); return; }
    setIdError(null); setBusy(true); setError(null); setFound(null); setDeleted(false); setDelError(null);
    try { setFound(await api.getCheck(cid, token.trim())); }
    catch (err) { setError(err instanceof AsliError ? err : new AsliError("network", "")); }
    finally { setBusy(false); }
  };

  const del = () => {
    if (!found) return;
    setConfirming(false); setDelError(null);
    startTransition(async () => {
      setOptimisticDeleted(true); // optimistic; rolled back automatically if the server refuses
      try {
        await api.deleteCheck(found.check_id, token.trim());
        removeHistory(found.check_id);
        setHistory(loadHistory());
        startTransition(() => setDeleted(true));
      }
      catch (err) { const d = describeError(err); setDelError(`${d.title} The check was not deleted. ${d.body}`.trim()); }
    });
  };

  const notFound = error?.status === 404;
  const err = error && !notFound ? describeError(error) : null;

  return (
    <section className="page wrap" aria-labelledby="saved-title">
      <div className="grid12">
        <div className="page-panel glass stack">
          <h1 id="saved-title">{t.savedLookupTitle}</h1>
          <p className="muted">{t.savedLookupIntro}</p>
          <form onSubmit={lookup} noValidate className="stack">
            <div><label className="label" htmlFor="cid">{t.savedIdLabel}</label>
              <input id="cid" className="input-text tnum" value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" spellCheck={false}
                aria-invalid={!!idError && !UUID.test(id.trim())} aria-describedby="saved-err" /></div>
            <div><label className="label" htmlFor="tok">{t.savedTokenLabel}</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="tok" className="input-text" type={show ? "text" : "password"} value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" spellCheck={false} aria-describedby="saved-err" />
                <button type="button" className="btn" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? t.savedHide : t.savedShow}</button>
              </div></div>
            <div id="saved-err" aria-live="polite">{idError && <Notice tone="coral" title={idError} />}</div>
            <button type="submit" className="btn btn-primary btn-block" aria-disabled={busy || !online}>{busy ? t.savedLookupBusy : t.savedLookupBtn}</button>
            {!online && <Notice tone="amber" icon="offline" live title={t.offlineTitle}>{t.offlineBody}</Notice>}
          </form>

          {notFound && <Notice tone="amber" live title="We couldn't find that check.">It may have expired after 30 days, been deleted, or the ID and token don't match. We can't recover a check without both.</Notice>}
          {history.length > 0 && (
            <div className="stack">
              <h2 style={{ fontSize: "1.125rem", margin: 0 }}>{t.savedHistoryTitle}</h2>
              <ul className="cards" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {history.map((h) => (
                  <li key={h.check_id} className="card" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <strong>{h.verdict_label}</strong>
                      <div className="small muted tnum">{h.check_id.slice(0, 8)}… · expires {fmtDate(h.expires_at)}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn" onClick={() => void loadEntry(h)} disabled={busy || !online}>{t.savedViewBtn}</button>
                      <button type="button" className="btn btn-text" onClick={() => { removeHistory(h.check_id); setHistory(loadHistory()); }}>{t.savedForgetBtn}</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {err && <Notice tone={error?.status === 429 ? "amber" : "coral"} live title={err.title}>{error?.status === 429 ? `Try again in ${error.retryAfter || 30} seconds.` : err.body}</Notice>}

          {found && (optimisticDeleted ? (
            <Notice tone="cyan" live title={deleted ? "Deleted. It's gone from our server." : "Deleting…"} />
          ) : (
            <div className="stack" aria-live="polite">
              <h2 className={`verdict-word ${VERDICT_CLASS[found.stored.verdict]}`} style={{ fontSize: "2rem", display: "flex", gap: 12, alignItems: "center" }}>
                <Icon name={VERDICT_CLASS[found.stored.verdict]} size={32} />{LABEL[found.stored.verdict]}
              </h2>
              <p className="small muted">Checked on <span className="tnum">{fmtDate(found.created_at)}</span>. Deleted automatically on <span className="tnum">{fmtDate(found.expires_at)}</span>.</p>
              <ol className="cards">
                {found.stored.results.map((r, i) => (
                  <li key={i} className={`card ${OUTCOME_CLASS[r.outcome]}`}>
                    <div className="card-head"><span className="outcome"><Icon name={OUTCOME_CLASS[r.outcome]} />{OUTCOME_WORD[r.outcome]}</span>
                      <span className="claim-type">{CLAIM_TYPE[r.claim_type] ?? r.claim_type}</span></div>
                    <p className="claimed">{r.claimed}</p>
                  </li>
                ))}
              </ol>
              {confirming ? (
                <div className="notice coral" role="group" aria-label="Confirm delete">
                  <div><p style={{ fontWeight: 600 }}>Delete this check for good?</p>
                    <div className="notice-actions"><button type="button" className="btn btn-danger" onClick={del}>Yes, delete it</button>
                      <button type="button" className="btn" onClick={() => setConfirming(false)}>Keep it</button></div></div>
                </div>
              ) : <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>Delete this check</button>}
            </div>
          ))}
          {delError && <Notice tone="coral" live title="Couldn't delete">{delError}</Notice>}
        </div>
      </div>
    </section>
  );
}
