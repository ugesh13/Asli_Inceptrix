import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { MOTION } from "../scene/config";

let lenis: Lenis | null = null;

/** autoRaf is true when no scene loop drives it (tier C); otherwise the scene calls tickLenis. */
export function startLenis(autoRaf: boolean) {
  if (lenis) return lenis;
  lenis = new Lenis({
    autoRaf,
    lerp: MOTION.M8_lenis.lerp,
    smoothWheel: true,
    syncTouch: false,
    anchors: { offset: MOTION.M8_lenis.anchorOffset },
    prevent: (node) => node.closest("textarea, [data-lenis-prevent]") !== null,
  });
  return lenis;
}
export function stopLenis() { lenis?.destroy(); lenis = null; }
export function tickLenis(time: number) { lenis?.raf(time); }
export function hasLenis() { return lenis !== null; }

/** Scroll to an element with Lenis if running, else natively (reduced motion = instant). */
export function scrollToEl(el: Element, smooth = true) {
  if (lenis) { lenis.scrollTo(el as HTMLElement, { offset: MOTION.M8_lenis.anchorOffset }); return; }
  const top = el.getBoundingClientRect().top + window.scrollY + MOTION.M8_lenis.anchorOffset;
  window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
}
export function scrollTop() {
  if (lenis) { lenis.scrollTo(0); return; }
  window.scrollTo({ top: 0 });
}
