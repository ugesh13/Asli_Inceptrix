import type Lenis from "lenis";
import { MOTION } from "../scene/config";

let lenis: Lenis | null = null;
let wanted = false;

/** Smooth wheel scrolling on desktop. Fetched separately so it never delays the page. */
export async function startLenis() {
  wanted = true;
  if (lenis || matchMedia("(pointer: coarse)").matches) return;
  const L = await import("lenis").then((m) => m.default, () => null); // didn't arrive: the browser's own scrolling stays
  if (!L || !wanted || lenis) return;
  lenis = new L({
    autoRaf: true, lerp: MOTION.lenis.lerp, smoothWheel: true, syncTouch: false, // links are nav.ts's job
    prevent: (node) => node.closest("textarea, [data-lenis-prevent]") !== null,
  });
}
export function stopLenis() { wanted = false; lenis?.destroy(); lenis = null; }

/** Scrolls with Lenis while it runs, else natively. */
export function scrollToY(top: number, smooth: boolean) {
  if (lenis) lenis.scrollTo(top, smooth ? { duration: 0.8 } : { immediate: true });
  else window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
}
/** Leaves the element's own scroll-margin-top free above it. */
export function scrollToEl(el: Element, smooth: boolean) {
  scrollToY(el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0), smooth);
}
