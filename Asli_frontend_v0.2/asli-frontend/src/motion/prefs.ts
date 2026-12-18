import { useSyncExternalStore } from "react";

const KEY = "asli-motion"; // a display preference only, not personal data
const mq = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (mq?.matches) return false;
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}
let allowed = read();

function emit() {
  allowed = read();
  document.documentElement.classList.toggle("motion-off", !allowed);
  listeners.forEach((l) => l());
}
mq?.addEventListener("change", emit);
if (typeof document !== "undefined") document.documentElement.classList.toggle("motion-off", !allowed);

export function motionAllowed() { return allowed; }
export function systemReducedMotion() { return !!mq?.matches; }
export function setMotion(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ }
  emit();
}
export function useMotionAllowed() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => allowed, () => true);
}
