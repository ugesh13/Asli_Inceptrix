import { useEffect, useRef, useState } from "react";
import { useText } from "../env";
import { motionAllowed } from "../motion/prefs";
import { scrollToY } from "../motion/lenis";
import { clamp01 } from "../scene/config";
import { Poster } from "../scene/Poster";
import { EXAMPLES } from "./labels";
import type { Check } from "./useCheck";

const BEST = [0.08, 0.5, 0.9]; // how far through the section each step is best seen

/**
 * The note under UV light. Scrolling moves a thread of light past three steps, and scene/Scene.ts reads the
 * same scroll to pull the note apart. `scrub` is off for reduced motion and very low screens: then it's a plain list.
 * styles/home.css decides that by itself ("The film"), so nothing moves when this code takes over.
 */
export function HowItWorks({ c, scrub }: { c: Check; scrub: boolean }) {
  const { S } = useText();
  const box = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!scrub || !el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), p = clamp01(-r.top / Math.max(1, r.height - innerHeight));
      el.style.setProperty("--p", p.toFixed(3));
      setStep(p < 0.3 ? 0 : p < 0.66 ? 1 : 2);
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(read); };
    addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon);
    read();
    return () => { removeEventListener("scroll", soon); removeEventListener("resize", soon); cancelAnimationFrame(raf); };
  }, [scrub]);

  const goStep = (i: number) => { const el = box.current; if (el) scrollToY(el.offsetTop + (el.offsetHeight - innerHeight) * BEST[i], motionAllowed()); };

  return (
    <section id="how" ref={box} className="how" data-dark aria-labelledby="how-title">
      <div className="how-stage">
        <div className="how-grid wrap">
          <div className="how-panel">
            <h2 id="how-title">{S.howTitle}</h2>
            <ol className="how-steps">
              {S.howSteps.map((s, i) => (
                <li key={s.id} className="how-step" data-active={!scrub || step === i} aria-current={scrub && step === i ? "step" : undefined}>
                  <h3>{scrub ? <button type="button" onClick={() => goStep(i)}>{s.h}</button> : s.h}</h3>
                  <div className="how-body"><p>{s.p}</p></div>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn-primary" onClick={() => c.runExample(EXAMPLES[0].text, "how")} disabled={!!c.running}>{c.running === "how" ? S.submitBusy : S.howTryExample}</button>
          </div>
          <div className="how-visual" data-stage="how"><Poster uv /></div>
        </div>
      </div>
    </section>
  );
}
