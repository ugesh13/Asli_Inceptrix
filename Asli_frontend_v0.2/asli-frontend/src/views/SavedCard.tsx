import { useState } from "react";
import type { StoredInfo } from "../api/types";
import { api, asError, errorText } from "../api/client";
import { useText } from "../env";
import { CopyButton } from "../ui/CopyButton";
import { Icon } from "../ui/Icon";
import { Notice } from "../ui/Notice";
import { addHistory, removeHistory } from "../ui/history";
import { fmtDate } from "./labels";
import { saveBlob } from "./download";
import type { Check, Done } from "./useCheck";

/** The key to a saved check. Shown once, so nothing moves on until the person has it somewhere safe. */
export function SavedCard({ info, done, c }: { info: StoredInfo; done: Done; c: Check }) {
  const { lang, S } = useText();
  const [ticked, setTicked] = useState(false);
  const [remembered, setRemembered] = useState(false);
  const [state, setState] = useState<"saved" | "deleting" | "deleted">("saved");
  const [problem, setProblem] = useState<string | null>(null);

  const remember = () => {
    if (!addHistory({ check_id: info.check_id, access_token: info.access_token, verdict: done.res.verdict, worded: !!done.res.wording?.length, created_at: done.at, expires_at: info.expires_at })) { setProblem(S.rememberFailed); return; }
    setRemembered(true); setProblem(null); c.keep();
  };
  const download = () => {
    const F = S.savedFile;
    saveBlob(new Blob([[F.head, `${S.savedIdLabel}: ${info.check_id}`, `${S.savedTokenLabel}: ${info.access_token}`, `${F.expires}: ${fmtDate(info.expires_at, lang)}`, "", F.warn, ""].join("\n")], { type: "text/plain;charset=utf-8" }), `asli-check-${info.check_id.slice(0, 8)}.txt`);
    c.keep();
  };
  const tick = (on: boolean) => { setTicked(on); if (on) c.keep(); else if (!remembered) c.unkeep(); };
  const remove = async () => {
    if (state !== "saved") return;
    setState("deleting"); setProblem(null);
    try { await api.deleteCheck(info.check_id, info.access_token); removeHistory(info.check_id); setState("deleted"); c.keep(); }
    catch (e) { const t = errorText(asError(e), S); setState("saved"); setProblem(`${t.title} ${S.notDeleted} ${t.body}`.trim()); }
  };

  if (state === "deleted") return <section id="saved-card" className="sheet saved-card" role="status"><h3>{S.savedDeletedTitle}</h3><p>{S.savedDeletedBody}</p></section>;
  return (
    <section id="saved-card" className="sheet saved-card" aria-labelledby="saved-card-title">
      <h3 id="saved-card-title"><Icon name="key" size={22} />{S.savedTitle}</h3>
      <p><strong>{S.savedWarn}</strong> {S.savedHowToKeep}</p>
      <div className="token-row"><span className="small muted">{S.savedIdLabel}</span><div><code>{info.check_id}</code><CopyButton text={info.check_id} what={S.savedIdLabel} /></div></div>
      <div className="token-row"><span className="small muted">{S.savedTokenLabel}</span><div><code>{info.access_token}</code><CopyButton text={info.access_token} what={S.savedTokenLabel} /></div></div>
      <div className="saved-ways">
        <button type="button" className="btn" onClick={remember} disabled={remembered}><Icon name={remembered ? "tick" : "bookmark"} />{S.savedRemember}</button>
        <button type="button" className="btn" onClick={download}><Icon name="download" />{S.savedDownloadTxt}</button>
      </div>
      <p className="small" role="status">{remembered ? S.savedRemembered : ""}</p>
      <label className="check"><input id="saved-keep" type="checkbox" checked={ticked} onChange={(e) => tick(e.target.checked)} /><span>{S.savedConfirmTick}</span></label>
      {c.gate && <Notice tone="amber" live title={S.savedNeedConfirm} />}
      {problem && <Notice tone="coral" live title={S.deleteFailedTitle}>{problem}</Notice>}
      <div className="saved-end">
        <p className="small muted">{S.savedAutoDelete(fmtDate(info.expires_at, lang))}</p>
        <button type="button" className="btn btn-danger" onClick={() => void remove()} aria-disabled={state === "deleting"}><Icon name="trash" />{state === "deleting" ? S.savedDeleting : S.savedDeleteBtn}</button>
      </div>
    </section>
  );
}
