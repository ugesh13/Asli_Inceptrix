import type { ClaimResult } from "../api/types";
import { inLang } from "../api/hindi";
import { useText } from "../env";
import { Icon } from "../ui/Icon";
import { TONE, fmtDate } from "./labels";
import { CLAIM_ICON, compareSides, fieldValues, recordsOf } from "./evidence";

const Values = ({ of }: { of: string[] }) => <>{of.map((v, i) => <span key={i}>{v}</span>)}</>;

/** The full record and where it came from. Everything here is text, never a link: it may come from a scammer. */
function Evidence({ r }: { r: ClaimResult }) {
  const { lang, S } = useText();
  const e = r.evidence;
  return (
    <details className="evidence">
      <summary>{S.evidenceSummary}</summary>
      <div className="evidence-body">
        <dl className="rec">
          <div><dt>{S.evidenceSource}</dt><dd>{e ? `${inLang(e.source, lang)}, ${e.is_sample_data ? `${S.shareSample}, ` : ""}${fmtDate(e.dataset_as_of, lang)}` : S.evidenceNone}</dd></div>
          {recordsOf(r).flatMap((rec, i) => Object.entries(rec).map(([k, v]) => {
            const values = fieldValues(k, v, lang);
            return values.length ? <div key={`${i}${k}`}><dt>{S.field[k] ?? k.replace(/_/g, " ")}</dt><dd className="tnum"><Values of={values} /></dd></div> : null;
          }))}
          <div><dt>{S.evidenceRule}</dt><dd>{r.reason_code}</dd></div>
          {lang === "hi" && <div lang="en"><dt lang="hi">{S.evidenceOriginal}</dt><dd>{r.explanation} {r.limits}</dd></div>}
        </dl>
        {e && <p><strong>{S.limitsLabel}</strong> {e.is_sample_data ? S.limitsSample : S.limitsDated(fmtDate(e.dataset_as_of, lang))}</p>}
      </div>
    </details>
  );
}

/** One claim: what the message says, what the list says, what that means, and what it doesn't prove. */
export function ClaimRow({ r, id, hot, onHot }: { r: ClaimResult; id: string; hot: boolean; onHot: (on: boolean) => void }) {
  const { lang, S } = useText();
  const tone = TONE[r.outcome], { said, label, found } = compareSides(r, S, lang);
  return (
    <li id={id} className={`claim tone-${tone} ${hot ? "is-hot" : ""}`} onPointerEnter={() => onHot(true)} onPointerLeave={() => onHot(false)}>
      <div className="claim-head">
        <h4 tabIndex={-1}><Icon name={CLAIM_ICON[r.claim_type]} size={22} />{S.claimType[r.claim_type]}</h4>
        <p className="outcome"><Icon name={tone} />{S.outcomeWord[r.outcome]}</p>
      </div>
      <dl className="compare">
        <div className="said"><dt>{S.inMessage}</dt><dd className="tnum"><Values of={said} /></dd></div>
        <div className="found"><dt>{label}</dt><dd className="tnum">{found === null ? <span className="nothing">{S.notLooked}</span> : found.length ? <Values of={found} /> : <span className="nothing">{S.notThere}</span>}</dd></div>
      </dl>
      <p className="explain">{inLang(r.explanation, lang)}</p>
      {r.outcome === "match" && <p className="safety-line">{S.safetyLine}</p>}
      <p className="limits small"><strong>{S.doesNotProve}</strong> {inLang(r.limits, lang)}</p>
      <Evidence r={r} />
    </li>
  );
}
