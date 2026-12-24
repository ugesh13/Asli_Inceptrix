import { useState } from "react";
import { LINKS } from "../config";
import { useText } from "../env";
import { Poster } from "../scene/Poster";
import { Ext } from "../ui/Links";
import { Rows } from "../ui/Rows";
import { sampleTip } from "./landingCopy";
import type { Check } from "./useCheck";

/** Which claims are checked against which list. */
export function Ledger() {
  const { L } = useText();
  return (
    <section id="claims" className="section wrap" aria-labelledby="ledger-title">
      <h2 id="ledger-title">{L.ledgerTitle}</h2>
      <p className="section-lead">{L.ledgerLead}</p>
      <Rows labelledBy="ledger-title" head={L.ledgerHead} rows={L.ledger.map((r) => ({ icon: r.icon, cells: [r.claim, r.list, r.get] }))} />
    </section>
  );
}

/** A made-up scam message. Choosing a phrase explains why it is a warning sign. */
export function Signs({ c }: { c: Check }) {
  const { lang, S, L } = useText();
  const [on, setOn] = useState(0);
  return (
    <section id="signs" className="section wrap" aria-labelledby="signs-title">
      <h2 id="signs-title">{L.signsTitle}</h2>
      <p className="section-lead">{L.signsLead}</p>
      <div className="signs">
        <div className="tip-msg">
          <p className="small muted">{L.signsFrom}</p>
          <p className="tip-text">
            {L.tip.map((p, i) => p.sign === undefined ? <span key={i}>{p.text}</span>
              : <button key={i} type="button" className="phrase" aria-pressed={on === p.sign} aria-controls="sign-note" onClick={() => setOn(p.sign!)}>{p.text}</button>)}
          </p>
          <p className="small muted">{L.signsHint}</p>
        </div>
        <div className="sign-side">
          {/* All four share one place, so the page doesn't jump when the text changes. */}
          <div id="sign-note" className="sign-notes" aria-live="polite">
            {L.signs.map((s, i) => <div key={i} className="sign-note" data-on={on === i}><h3>{s.h}</h3><p>{s.p}</p></div>)}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => c.runExample(sampleTip(lang), "signs")} disabled={!!c.running}>{c.running === "signs" ? S.submitBusy : L.signsCheck}</button>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const { S, L } = useText();
  return (
    <section id="faq" className="section wrap faq" aria-labelledby="faq-title">
      <div className="faq-side">
        <h2 id="faq-title">{L.faqTitle}</h2>
        <div className="paid-block">
          <h3>{S.paidTitle}</h3>
          <p>{S.paidBody}</p>
          <div className="btn-row"><Ext href={LINKS.helpline} className="btn">{S.paidCall}</Ext><Ext href={LINKS.cyber} className="btn">{S.paidReport}</Ext></div>
        </div>
      </div>
      <div className="faq-list">
        {L.faq.map((f) => <details key={f.q}><summary>{f.q}<span className="plus" aria-hidden="true" /></summary><p>{f.a}</p></details>)}
      </div>
    </section>
  );
}

export function FinalCta() {
  const { L } = useText();
  return (
    <section className="final wrap" aria-labelledby="cta-title">
      <div className="final-visual" data-stage="final"><Poster /></div>
      <div className="final-text">
        <h2 id="cta-title">{L.ctaTitle}</h2>
        <p className="section-lead">{L.ctaLead}</p>
        <a href="/#checker" data-link className="btn btn-primary btn-xl">{L.ctaCheck}</a>
      </div>
    </section>
  );
}
