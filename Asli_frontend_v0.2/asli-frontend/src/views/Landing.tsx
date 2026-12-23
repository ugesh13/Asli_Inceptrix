import { useState } from "react";
import { Poster } from "../scene/Poster";
import { LANDING } from "./landingCopy";
import type { Lang } from "../i18n";

export function Ledger({ lang }: { lang: Lang }) {
  const L = LANDING[lang];
  return (
    <section id="claims" className="section wrap" aria-labelledby="ledger-title">
      <div className="section-head"><h2 id="ledger-title">{L.ledgerTitle}</h2><p className="section-lead">{L.ledgerLead}</p></div>
      <div className="ledger" role="table" aria-labelledby="ledger-title">
        <div className="ledger-row ledger-head" role="row">{L.ledgerHead.map((h) => <span key={h} role="columnheader">{h}</span>)}</div>
        {L.ledger.map((r) => (
          <div key={r.claim} className="ledger-row slab tilt" data-tilt="2.5" role="row">
            <strong role="cell">{r.claim}</strong><span role="cell">{r.list}</span><span role="cell">{r.get}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** A sample scam message. Choosing a phrase explains why it is a warning sign. */
export function Flags({ lang }: { lang: Lang }) {
  const L = LANDING[lang];
  const [on, setOn] = useState(0);
  return (
    <section id="signs" className="section wrap" aria-labelledby="flags-title">
      <div className="section-head"><h2 id="flags-title">{L.flagsTitle}</h2><p className="section-lead">{L.flagsLead}</p></div>
      <div className="signs">
        <div className="tip-msg slab">
          <p className="small muted">{L.tipFrom}</p>
          <p className="tip-text">
            {L.tip.map((p, i) => p.flag === undefined ? <span key={i}>{p.text}</span> : (
              <button key={i} type="button" className="flag-mark" aria-pressed={on === p.flag} aria-controls="flag-note" onClick={() => setOn(p.flag!)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOn(p.flag!); }}>{p.text}</button>
            ))}
          </p>
          <p className="small muted">{L.flagsHint}</p>
        </div>
        <div id="flag-note" className="flag-note" aria-live="polite"><div key={on} className="flag-in"><h3>{L.flags[on].h}</h3><p>{L.flags[on].p}</p></div></div>
      </div>
    </section>
  );
}

export function Faq({ lang }: { lang: Lang }) {
  const L = LANDING[lang];
  return (
    <section id="faq" className="section wrap" aria-labelledby="faq-title">
      <div className="faq-grid">
        <h2 id="faq-title">{L.faqTitle}</h2>
        <div className="faq-list">
          {L.faq.map((f) => <details key={f.q} className="faq-item slab"><summary>{f.q}<span className="plus" aria-hidden="true" /></summary><p>{f.a}</p></details>)}
        </div>
      </div>
    </section>
  );
}

export function FinalCta({ lang, label, onGo }: { lang: Lang; label: string; onGo: () => void }) {
  const L = LANDING[lang];
  return (
    <section className="final wrap" aria-labelledby="cta-title">
      <div className="final-visual" data-stage="final"><Poster /></div>
      <div className="final-text"><h2 id="cta-title">{L.ctaTitle}</h2><p className="section-lead">{L.ctaLead}</p><button type="button" className="btn btn-primary btn-xl" onClick={onGo}>{label}</button></div>
    </section>
  );
}
