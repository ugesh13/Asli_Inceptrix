import { Counter, Reveal } from "../ui/Fx";
import { Icon } from "../ui/Icon";
import { LANDING as L } from "./landingCopy";

/** Floating glass chips that drift over the 3D orb (decorative; the same facts are in the text). */
export function HeroChips() {
  return (
    <div className="hero-chips" aria-hidden="true">
      <div className="chip-float c1 glass-lite"><span className="dot cyan" />SEBI register + NSE lists</div>
      <div className="chip-float c2 glass-lite"><Icon name="match" size={18} />Evidence for every claim</div>
      <div className="chip-float c3 glass-lite"><Icon name="lens" size={18} />Checked in seconds</div>
    </div>
  );
}

export function Marquee() {
  const items = [...L.marquee, ...L.marquee];
  return (
    <section className="marquee-wrap" aria-label="What Asli checks">
      <div className="marquee glass-lite">
        <div className="marquee-track" aria-hidden="true">
          {items.map((m, i) => <span key={i}><i />{m}</span>)}
        </div>
        <ul className="sr-only">{L.marquee.map((m) => <li key={m}>{m}</li>)}</ul>
      </div>
    </section>
  );
}

function Viz({ id }: { id: string }) {
  if (id === "sebi") return (
    <div className="viz viz-record" aria-hidden="true">
      <div className="vr"><span>Registration no.</span><b className="tnum">INH990000201</b><Icon name="match" size={18} /></div>
      <div className="vr"><span>Name</span><b>Sample Advisors LLP</b><Icon name="match" size={18} /></div>
      <div className="vr bad"><span>Phone</span><b className="tnum">•••• ••3210</b><Icon name="warning" size={18} /></div>
    </div>
  );
  if (id === "nse") return (
    <div className="viz viz-tick" aria-hidden="true">
      <div className="vt"><b>SMPLBANK</b><span className="ok">Listed</span></div>
      <div className="vt"><b>RELIANCE</b><span className="ok">Listed</span></div>
      <div className="vt"><b>MOONSHOT</b><span className="un">Not found</span></div>
      <div className="vt"><b>TATAMOTORS</b><span className="ok">Listed</span></div>
      <div className="vt"><b>HDFCBANK</b><span className="ok">Listed</span></div>
      <div className="vt"><b>QUICKGAIN</b><span className="un">Not found</span></div>
    </div>
  );
  if (id === "cross") return (
    <div className="viz viz-cross" aria-hidden="true">
      <span className="tnum">98765 43210</span><i>≠</i><span className="tnum">98100 22011</span>
    </div>
  );
  if (id === "shot") return (
    <div className="viz viz-shot" aria-hidden="true">
      <div className="phone"><span /><span /><span /><span /><em /></div>
    </div>
  );
  if (id === "priv") return (
    <div className="viz viz-priv" aria-hidden="true">
      <div className="ring"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 018 0v3" /></svg></div>
    </div>
  );
  return (
    <div className="viz viz-lang" aria-hidden="true">
      <p>Check the tip before you pay.</p>
      <p lang="hi">भुगतान करने से पहले टिप जांचें।</p>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="section wrap" aria-labelledby="features-title">
      <Reveal className="section-head">
        <h2 id="features-title">{L.featuresTitle}</h2>
        <p className="section-lead">{L.featuresLead}</p>
      </Reveal>
      <div className="bento">
        {L.features.map((f, i) => (
          <Reveal key={f.id} delay={i * 70} className={`bento-card tilt spot glass ${f.size}`} data-tilt="5">
            <Viz id={f.viz} />
            <div className="bento-copy">
              <h3>{f.h}</h3>
              <p>{f.p}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Flags() {
  return (
    <section id="signs" className="section wrap" aria-labelledby="flags-title">
      <Reveal className="section-head">
        <h2 id="flags-title">{L.flagsTitle}</h2>
        <p className="section-lead">{L.flagsLead}</p>
      </Reveal>
      <div className="flags">
        {L.flags.map((f, i) => (
          <Reveal key={f.h} delay={i * 90} className="flag tilt spot glass" data-tilt="9">
            <span className="flag-ic" aria-hidden="true"><Icon name="warning" size={24} /></span>
            <h3>{f.h}</h3>
            <p>{f.p}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Stats({ motion }: { motion: boolean }) {
  return (
    <section className="section wrap" aria-label="Asli in numbers">
      <Reveal className="stats glass">
        {L.stats.map((s) => (
          <div key={s.label} className="stat">
            <div className="stat-n"><Counter to={s.n} suffix={s.suffix} motion={motion} /></div>
            <div className="stat-l">{s.label}</div>
            <div className="stat-s muted small">{s.sub}</div>
          </div>
        ))}
      </Reveal>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="section wrap" aria-labelledby="faq-title">
      <div className="grid12">
        <Reveal className="faq-head">
          <h2 id="faq-title">{L.faqTitle}</h2>
        </Reveal>
        <div className="faq-list">
          {L.faq.map((f, i) => (
            <Reveal as="details" key={f.q} delay={i * 60} className="faq-item glass">
              <summary>{f.q}<span className="plus" aria-hidden="true" /></summary>
              <p>{f.a}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta({ onGo }: { onGo: () => void }) {
  return (
    <section className="section wrap final" aria-labelledby="cta-title">
      <Reveal className="final-card tilt glass" data-tilt="3">
        <h2 id="cta-title">{L.ctaTitle}</h2>
        <p>{L.ctaLead}</p>
        <button type="button" className="btn btn-primary btn-xl" onClick={onGo}>{L.ctaButton}</button>
      </Reveal>
    </section>
  );
}
