import { useSyncExternalStore } from "react";
import { storeLang, readStoredLang, type Lang } from "./i18n";

/**
 * Browser state as external stores. Each has a server value, so the HTML made at build time and the
 * first client render are identical (no hydration flash); React then switches to the live value.
 */
function useMedia(q: string, server: boolean) {
  return useSyncExternalStore((cb) => { const m = matchMedia(q); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia(q).matches, () => server);
}
export const useWide = () => useMedia("(min-width: 1024px)", true);
export const useTall = () => useMedia("(min-height: 560px)", true);

export function useOnline() {
  return useSyncExternalStore((cb) => {
    addEventListener("online", cb); addEventListener("offline", cb);
    return () => { removeEventListener("online", cb); removeEventListener("offline", cb); };
  }, () => navigator.onLine, () => true);
}

const pathSubs = new Set<() => void>();
export function navigate(path: string) { history.pushState(null, "", path); pathSubs.forEach((f) => f()); }
export function usePath(server: string) {
  return useSyncExternalStore((cb) => {
    pathSubs.add(cb); addEventListener("popstate", cb);
    return () => { pathSubs.delete(cb); removeEventListener("popstate", cb); };
  }, () => location.pathname.replace(/(.)\/$/, "$1"), () => server);
}

let lang: Lang | null = null;
const langSubs = new Set<() => void>();
export function setLang(l: Lang) { lang = l; storeLang(l); langSubs.forEach((f) => f()); }
export function useLang(): Lang {
  return useSyncExternalStore((cb) => { langSubs.add(cb); return () => { langSubs.delete(cb); }; },
    () => (lang ??= readStoredLang()), () => "en");
}
