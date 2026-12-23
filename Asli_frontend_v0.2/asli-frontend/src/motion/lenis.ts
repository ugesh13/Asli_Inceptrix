import type Lenis from "lenis";
import "lenis/dist/lenis.css";
import { MOTION } from "../scene/config";

let lenis: Lenis | null = null;
let wanted = false;

/** Smooth wheel scrolling on desktop. Fetched separately so it never delays the page. */
export async function startLenis() {
  wanted = true;
  if (lenis || matchMedia("(pointer: coarse)").matches) return;
  const { default: L } = await import("lenis");
  if (!wanted || lenis) return;
  lenis = new L({
    autoRaf: true, lerp: MOTION.lenis.lerp, smoothWheel: true, syncTouch: false,
    anchors: true, // sections carry their own top padding, so no extra offset
    prevent: (node) => node.closest("textarea, [data-lenis-prevent]") !== null,
  });
}
export function stopLenis() { wanted = false; lenis?.destroy(); lenis = null; }

/** Scroll to an element with Lenis if running, else natively (motion off = instant). */
export function scrollToEl(el: Element, smooth = true) {
  if (lenis) { lenis.scrollTo(el as HTMLElement, { duration: 0.8 }); return; }
  window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0), behavior: smooth ? "smooth" : "auto" });
}
export function scrollTop() {
  if (lenis) { lenis.scrollTo(0, { immediate: true }); return; }
  window.scrollTo({ top: 0 });
}
