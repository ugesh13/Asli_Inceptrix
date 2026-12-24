import { useSyncExternalStore } from "react";
import { STRINGS, readStoredLang, storeLang, type Lang } from "./i18n";
import { LANDING } from "./views/landingCopy";

/**
 * Browser state as external stores. Each has a server value, so the HTML made at build time and the
 * first client render are identical (no hydration flash); React then switches to the live value.
 */
export function useTall() {
  const q = "(min-height: 560px)";
  return useSyncExternalStore((cb) => { const m = matchMedia(q); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia(q).matches, () => true);
}

export function useOnline() {
  return useSyncExternalStore((cb) => {
    addEventListener("online", cb); addEventListener("offline", cb);
    return () => { removeEventListener("online", cb); removeEventListener("offline", cb); };
  }, () => navigator.onLine, () => true);
}

/** "/saved/" and "/saved" are the same page. */
export const cleanPath = (p: string) => p.replace(/(.)\/$/, "$1");
const pathSubs = new Set<() => void>();
export const pathChanged = () => pathSubs.forEach((f) => f());
export function usePath(server: string) {
  return useSyncExternalStore((cb) => {
    pathSubs.add(cb); addEventListener("popstate", cb);
    return () => { pathSubs.delete(cb); removeEventListener("popstate", cb); };
  }, () => cleanPath(location.pathname), () => server);
}

/** Runs `fn` once the page has loaded and has nothing else to do. Returns a way to call it off. */
export function whenQuiet(fn: () => void): () => void {
  const canIdle = "requestIdleCallback" in window; // Safari can't
  let id = 0;
  const wait = () => { id = canIdle ? requestIdleCallback(fn, { timeout: 800 }) : setTimeout(fn, 150) as unknown as number; };
  if (document.readyState === "complete") wait(); else addEventListener("load", wait, { once: true });
  return () => { removeEventListener("load", wait); if (canIdle) cancelIdleCallback(id); else clearTimeout(id); };
}

let lang: Lang | null = null;
const langSubs = new Set<() => void>();
export function setLang(l: Lang) { lang = l; storeLang(l); langSubs.forEach((f) => f()); }

/** The words of the interface, in the reader's language. */
export function useText() {
  const now: Lang = useSyncExternalStore((cb) => { langSubs.add(cb); return () => { langSubs.delete(cb); }; },
    () => (lang ??= readStoredLang()), () => "en");
  return { lang: now, S: STRINGS[now], L: LANDING[now] };
}
