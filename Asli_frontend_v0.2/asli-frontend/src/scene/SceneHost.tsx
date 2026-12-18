import { useEffect, useRef, useState } from "react";
import type { Tier } from "./config";
import { sceneBus } from "./bus";
import { Poster } from "./Poster";
import { startLenis, stopLenis, tickLenis } from "../motion/lenis";

interface Props { tier: Tier; motion: boolean; onTier: (t: Tier) => void; onReady: () => void; }

/** Owns the fixed canvas. Loads three.js only after the form has painted (prompt section 8). */
export function SceneHost({ tier, motion, onTier, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [dim, setDim] = useState(sceneBus.get().dim);

  useEffect(() => sceneBus.subscribe((s) => setDim(s.dim)), []);

  // Lenis: on whenever motion is allowed. The scene loop drives it; tier C uses autoRaf.
  useEffect(() => {
    if (!motion) { stopLenis(); return; }
    startLenis(tier === "C");
    return () => stopLenis();
  }, [motion, tier]);

  useEffect(() => {
    if (tier === "C") { onReady(); return; }
    let disposed = false;
    let scene: import("./Scene").Scene | null = null;
    let unsub = () => {};
    const go = async () => {
      const { Scene } = await import("./Scene");
      if (disposed || !canvasRef.current) return;
      try {
        scene = new Scene(canvasRef.current, {
          tier,
          onTierDrop: (t) => onTier(t),
          onFirstFrame: () => { setLive(true); onReady(); },
          onFrame: (t) => tickLenis(t),
        });
      } catch {
        onTier("C"); // WebGL failed at runtime: fall back to the poster
        return;
      }
      const apply = () => {
        const s = sceneBus.get();
        scene?.setState(s.state, s.outcomes);
        scene?.setHowProgress(s.howProgress);
      };
      apply();
      unsub = sceneBus.subscribe(apply);
      if (import.meta.env.DEV) (window as unknown as { __asliScene?: unknown }).__asliScene = scene;
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const handle = ric ? ric(() => void go(), { timeout: 600 }) : window.setTimeout(() => void go(), 200);
    return () => {
      disposed = true;
      if (!ric) clearTimeout(handle);
      unsub();
      scene?.dispose();
      scene = null;
      setLive(false);
    };
  }, [tier, onTier, onReady]);

  return (
    <div className="scene-layer" aria-hidden="true" style={{ opacity: dim }}>
      {tier === "C" ? <Poster /> : (
        <>
          {!live && <Poster />}
          <canvas key={tier} ref={canvasRef} style={{ opacity: live ? 1 : 0, transition: "opacity 600ms ease", position: "absolute", inset: 0 }} />
        </>
      )}
    </div>
  );
}
