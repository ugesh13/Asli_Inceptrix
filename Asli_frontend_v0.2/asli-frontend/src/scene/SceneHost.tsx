import { useEffect, useRef } from "react";
import type { Tier } from "./config";
import { sceneBus } from "./bus";
import { motionAllowed } from "../motion/prefs";
import { startLenis, stopLenis } from "../motion/lenis";

/** Owns the fixed canvas. three.js is fetched only after the page has loaded and gone quiet. */
export function SceneHost({ tier, motion, onTier }: { tier: Tier; motion: boolean; onTier: (t: Tier) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => { if (!motion || !motionAllowed()) return; void startLenis(); return stopLenis; }, [motion]);

  useEffect(() => {
    if (tier === "C") return;
    let dead = false, scene: import("./Scene").Scene | null = null, unsub = () => {};
    const html = document.documentElement;
    const go = async () => {
      if (dead) return;
      const [{ Scene }] = await Promise.all([import("./Scene"), document.fonts?.load("700 40px 'Anek Latin'")]);
      if (dead || !ref.current) return;
      try {
        scene = new Scene(ref.current, { tier, onTierDrop: onTier, onFirstFrame: () => html.classList.add("scene-live") });
      } catch { onTier("C"); return; } // no usable WebGL: the HTML poster stays
      const apply = () => { const s = sceneBus.get(); scene?.setState(s.state, s.outcomes); };
      apply();
      unsub = sceneBus.subscribe(apply);
    };
    const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(() => void go(), { timeout: 800 }) : setTimeout(() => void go(), 150));
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
    return () => { dead = true; removeEventListener("load", idle); unsub(); scene?.dispose(); html.classList.remove("scene-live"); };
  }, [tier, onTier]);

  return <div className="scene-layer" aria-hidden="true">{tier !== "C" && <canvas key={tier} ref={ref} />}</div>;
}
