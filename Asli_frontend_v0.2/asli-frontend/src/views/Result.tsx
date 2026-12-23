import { startTransition, useOptimistic, useState } from "react";
import type { CheckResponse } from "../api/types";
import { api, describeError } from "../api/client";
import { Icon } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { CopyButton } from "../ui/CopyButton";
import { downloadProofCard } from "../ui/ProofCard";
import { removeHistory } from "../ui/history";
import { CLAIM_TYPE, OUTCOME_CLASS, OUTCOME_ICON, OUTCOME_WORD, VERDICT_CLASS, fmtDate } from "./labels";
import { STRINGS, type Lang } from "../i18n";

/** Record fields come from a scammer's message or a register: always rendered as text. */
function Record({ rec }: { rec: Record<string, unknown> }) {
  const entries = Object.entries(rec).filter(([, v]) => v !== null && v !== "");
  if (!entries.length) return null;
  return (
    <dl className="rec">
      {entries.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k.replace(/_/g, " ")}</dt>
          <dd className="tnum">{typeof v === "object" ? JSON.stringify(v) : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Result({ data, headingRef, onAgain, motion, lang = "en", isExample = false }: {
  data: CheckResponse; headingRef: React.RefObject<HTMLHeadingElement | null>; onAgain: () => void; motion: boolean; lang?: Lang; isExample?: boolean;
}) {
  const t = STRINGS[lang];
  const vClass = VERDICT_CLASS[data.verdict];
  const [deleted, setDeleted] = useState(false);
  const [optimisticDeleted, setOptimisticDeleted] = useOptimistic(deleted);
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [dismissWarn, setDismissWarn] = useState(false);

  const downloadCredsTxt = () => {
    if (!data.stored) return;
    const body = [
      "Asli — Saved Check Credentials",
      `Check ID: ${data.stored.check_id}`,
      `Access token: ${data.stored.access_token}`,
      `Expires: ${data.stored.expires_at}`,
      "",
      "Warning: Keep this file private. Anyone with both values can view or delete this check.",
    ].join("\n");
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `asli-check-${data.stored.check_id.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAgain = () => {
    if (data.stored && !deleted && !savedConfirmed) {
      setDismissWarn(true);
      return;
    }
    setDismissWarn(false);
    onAgain();
  };

  const del = () => {
    if (!data.stored || deleting) return; // no duplicate deletes
    const { check_id, access_token } = data.stored;
    setDelError(null);
    setDeleting(true);
    startTransition(async () => {
      setOptimisticDeleted(true); // shown as deleted at once; rolled back below if the server refuses
      try {
        await api.deleteCheck(check_id, access_token);
        removeHistory(check_id);
        startTransition(() => setDeleted(true));
      } catch (e) {
        const err = describeError(e);
        setDelError(`${err.title} The check was not deleted. ${err.body}`.trim());
      } finally {
        setDeleting(false);
      }
    });
  };

  return (
    <section id="result" className="result wrap" aria-labelledby="verdict-heading">
      <div className="grid12">
        <div className={`sheet glass ${motion ? "sheet-enter" : ""}`}>
          <div className="verdict-head">
            <span className={`verdict-word ${vClass}`}><Icon name={vClass} size={44} /></span>
            <h2 id="verdict-heading" ref={headingRef} tabIndex={-1} className={`verdict-word ${vClass} ${motion ? "sweep" : ""}`}>
              {t.verdictLabel[data.verdict]}
            </h2>
            {isExample && <span className="example-tag">{t.exampleTag}</span>}
          </div>
          <p className="summary">{data.summary}</p>
          {data.verdict === "records_match" && <p className="safety-line">{t.safetyLine}</p>}
          {data.data_notice && <Notice tone="amber" title="About the data">{data.data_notice}</Notice>}
          {data.contradictions && data.contradictions.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Notice tone="coral" title={t.contradictionTitle}>
                <p>{data.contradictions.join(" ")}</p>
                <div className="flow-nodes" style={{ marginTop: 8 }}>
                  <span>{t.flowMessage}</span>
                  <span aria-hidden="true">→</span>
                  <span>{t.flowClaims}</span>
                  <span aria-hidden="true">→</span>
                  <span>{t.flowRecords}</span>
                  <span aria-hidden="true">→</span>
                  <strong>{t.flowMismatch}</strong>
                </div>
              </Notice>
            </div>
          )}
          {data.upi_signals && data.upi_signals.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <Notice tone="amber" title={t.upiTitle}>
                {data.upi_signals.map((u) => `${u.upi_id}: ${u.note}`).join(" ")}
              </Notice>
            </div>
          )}

          {data.results.length === 0 ? (
            <div style={{ marginTop: 24 }}>
              <Notice tone="plain" title="We couldn't find anything we can check in this message.">
                There was no SEBI registration number, share name, phone number, email, UPI ID or link in it. Promises like
                "guaranteed returns" can't be checked against a list, and SEBI-registered advisers are not allowed to guarantee returns.
              </Notice>
            </div>
          ) : (
            <ol className="cards" aria-label="Result for each claim">
              {data.results.map((r, i) => {
                const oc = OUTCOME_CLASS[r.outcome];
                return (
                  <li key={i} className={`card ${oc}`} style={motion ? { animationDelay: `${60 * i + 120}ms` } : undefined}>
                    <div className="card-head">
                      <span className="outcome"><Icon name={OUTCOME_ICON[r.outcome]} />{t.outcomeWord[r.outcome] ?? OUTCOME_WORD[r.outcome]}</span>
                      <span className="claim-type">{t.claimType[r.claim_type] ?? CLAIM_TYPE[r.claim_type] ?? r.claim_type}</span>
                    </div>
                    <p className="claimed">{r.claimed}</p>
                    <p className="explain">{r.explanation}</p>
                    {r.evidence && (
                      <p style={{ marginTop: 8 }}>
                        <span className={`source-chip ${r.evidence.is_sample_data ? "sample" : "official"}`}>
                          <Icon name={r.evidence.is_sample_data ? "unknown" : "match"} />
                          {r.evidence.source}: {r.evidence.is_sample_data ? t.sourceSample : `${t.sourceOfficial}, ${fmtDate(r.evidence.dataset_as_of)}`}
                        </span>
                      </p>
                    )}
                    <p className="small muted" style={{ marginTop: 6 }}>
                      {t.doesNotProve} {r.limits}
                    </p>
                    <details className="evidence">
                      <summary>{t.evidenceSummary}</summary>
                      <div className="ev-body">
                        {r.evidence ? (
                          <p className="small">
                            Source: {r.evidence.source}. Our copy is dated <span className="tnum">{fmtDate(r.evidence.dataset_as_of)}</span>
                            {r.evidence.is_sample_data ? ". This is SAMPLE data, made up for the prototype." : "."}
                          </p>
                        ) : <p className="small muted">No record was used for this claim.</p>}
                        {r.evidence?.record && <Record rec={r.evidence.record} />}
                        <p className="small"><strong>Limits:</strong> {r.limits}</p>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          )}

          <Notice tone="cyan" title={t.nextStepTitle}>{t.nextStep[data.verdict]}</Notice>
          {dismissWarn && data.stored && !deleted && !savedConfirmed && (
            <div style={{ marginTop: 12 }}>
              <Notice tone="amber" live title={t.savedNeedConfirm} />
            </div>
          )}
          <div className="next-steps" style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button type="button" className="btn btn-primary" onClick={handleAgain}>{t.checkAnother}</button>
            <button type="button" className="btn" onClick={() => downloadProofCard(data)}>{t.downloadProof}</button>
            <button type="button" className="btn" onClick={() => window.print()}>{t.printPdf}</button>
          </div>
          <p className="disclaimer small muted">{data.disclaimer}</p>
        </div>

        <aside className="side" aria-label="More about this check">
          <div className="result-seal" data-stage="result" aria-hidden="true"><i className={`seal-css ${vClass}`}><Icon name={vClass} size={64} /></i></div>
          {data.not_checked.length > 0 && (
            <div className="side-card glass">
              <h2>{t.notCheckedTitle}</h2>
              <ul>{data.not_checked.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </div>
          )}
          {data.save_failed && <Notice tone="amber" title={t.saveFailedTitle}>{t.saveFailedBody}</Notice>}
          {data.stored && (
            <div className="side-card glass">
              <h2>{optimisticDeleted ? t.savedDeletedTitle : t.savedTitle}</h2>
              {optimisticDeleted ? (
                <p style={{ marginTop: 12 }}>{deleted ? "It's gone from our server." : "Deleting…"}</p>
              ) : (
                <>
                  <p className="small" style={{ marginTop: 12 }}><strong>{t.savedWarn}</strong> {t.savedHowToKeep}</p>
                  <div className="token-row"><span className="small muted">{t.savedIdLabel}</span>
                    <div className="row"><code className="tnum">{data.stored.check_id}</code><CopyButton text={data.stored.check_id} label="check ID" /></div></div>
                  <div className="token-row"><span className="small muted">{t.savedTokenLabel}</span>
                    <div className="row"><code>{data.stored.access_token}</code><CopyButton text={data.stored.access_token} label="access token" /></div></div>
                  <button type="button" className="btn btn-block" style={{ marginTop: 12 }} onClick={downloadCredsTxt}>{t.savedDownloadTxt}</button>
                  <label className="check" style={{ marginTop: 8 }}>
                    <input type="checkbox" checked={savedConfirmed} onChange={(e) => { setSavedConfirmed(e.target.checked); if (e.target.checked) setDismissWarn(false); }} />
                    <span className="small">{t.savedConfirmTick}</span>
                  </label>
                  <p className="small muted" style={{ marginTop: 8 }}>Deleted automatically on <span className="tnum">{fmtDate(data.stored.expires_at)}</span>.</p>
                  <button type="button" className="btn btn-danger btn-block" style={{ marginTop: 12 }} onClick={del} aria-disabled={deleting}>Delete this saved check</button>
                </>
              )}
              {delError && <div style={{ marginTop: 12 }}><Notice tone="coral" live title="Couldn't delete">{delError}</Notice></div>}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
