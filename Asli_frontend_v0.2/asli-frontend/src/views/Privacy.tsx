import type { SourcesResponse } from "../api/types";
import { GRIEVANCE_CONTACT, HOST } from "../config";
import { useText } from "../env";
import { Rows } from "../ui/Rows";

export function Privacy({ sources }: { sources: SourcesResponse | null }) {
  const { S } = useText();
  const R = S.privacyRows;
  // Until the server has said it can't read screenshots, describe the case where the most is shared.
  const rows = [R.message, sources?.image_reading === false ? R.imageOff : R.imageOn, R.saved, R.token, R.ip, R.logs];
  const parts: [string, string][] = [["handled", S.privacyTableH], ["device", S.privacyDeviceH], ["deleting", S.privacyDeleteH], ["never", S.privacyNotH], ["age", S.privacyAgeH], ["host", S.privacyHostH]];
  if (GRIEVANCE_CONTACT) parts.push(["contact", S.privacyContactH]);
  return (
    <article className="page wrap privacy" aria-labelledby="privacy-title">
      <div className="page-head"><h1 id="privacy-title">{S.privacyTitle}</h1><p className="section-lead">{S.privacyLead}</p></div>
      <nav className="contents" aria-labelledby="contents-title">
        <h2 id="contents-title">{S.privacyContents}</h2>
        <ul>{parts.map(([id, title]) => <li key={id}><a href={`/privacy#${id}`} data-link>{title}</a></li>)}</ul>
      </nav>
      <div className="prose">
        <section id="handled"><h2 id="handled-title">{S.privacyTableH}</h2>
          <Rows labelledBy="handled-title" head={S.privacyHead} rows={rows.map((cells) => ({ cells: cells.map((x) => x.replace("{days}", String(HOST.logDays))) }))} /></section>
        <section id="device"><h2>{S.privacyDeviceH}</h2><ul>{S.privacyDevice.map((x) => <li key={x}>{x}</li>)}</ul></section>
        <section id="deleting"><h2>{S.privacyDeleteH}</h2><p>{S.privacyDeleteP}</p><p><a href="/saved" data-link className="btn">{S.privacyDeleteLink}</a></p></section>
        <section id="never"><h2>{S.privacyNotH}</h2><ul>{S.privacyNot.map((x) => <li key={x}>{x}</li>)}</ul></section>
        <section id="age"><h2>{S.privacyAgeH}</h2><p>{S.privacyAgeP}</p></section>
        <section id="host"><h2>{S.privacyHostH}</h2><p>{S.privacyHostP(HOST.name)}</p></section>
        {GRIEVANCE_CONTACT && <section id="contact"><h2>{S.privacyContactH}</h2><p>{GRIEVANCE_CONTACT}</p></section>}
        <p className="small muted">{S.privacyNote}</p>
      </div>
    </article>
  );
}
