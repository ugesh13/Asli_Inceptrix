import { useCallback, useEffect, useState } from "react";
import type { SourcesResponse } from "./api/types";
import { api } from "./api/client";
import type { Tier } from "./scene/config";
import { MOTION } from "./scene/config";
import { pickTier } from "./scene/tier";
import { SceneHost } from "./scene/SceneHost";
import { sceneBus } from "./scene/bus";
import { setMotion, systemReducedMotion, useMotionAllowed } from "./motion/prefs";
import { scrollTop } from "./motion/lenis";
import { Icon } from "./ui/Icon";
import { Home } from "./views/Home";
import { Saved } from "./views/Saved";
import { Privacy } from "./views/Privacy";
import { NotFound } from "./views/NotFound";
import { STRINGS, readStoredLang, storeLang, type Lang } from "./i18n";
import { fmtDate } from "./views/labels";
import { useFx } from "./ui/Fx";
import { LANDING } from "./views/landingCopy";
import type { DatasetView } from "./api/types";

const ROUTES = ["/", "/saved", "/privacy"] as const;

function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-link]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      if (url.pathname !== location.pathname) history.pushState(null, "", url.pathname + url.hash);
      setPath(url.pathname);
      if (url.hash) document.querySelector(url.hash)?.scrollIntoView(); else scrollTop();
    };
    addEventListener("popstate", onPop);
    document.addEventListener("click", onClick);
    return () => { removeEventListener("popstate", onPop); document.removeEventListener("click", onClick); };
  }, []);
  return path;
}

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);
  return online;
}

function useWide() {
  const [wide, setWide] = useState(() => matchMedia("(min-width: 1024px)").matches);
  useEffect(() => {
    const mq = matchMedia("(min-width: 1024px)");
    const f = () => setWide(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return wide;
}

export function App() {
  const path = usePath();
  const online = useOnline();
  const motion = useMotionAllowed();
  const wide = useWide();
  const [tier, setTier] = useState<Tier>(() => pickTier(motion));
  const [sources, setSources] = useState<SourcesResponse | null>(null);
  const [sourcesError, setSourcesError] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [lang, setLang] = useState<Lang>(() => readStoredLang());
  const t = STRINGS[lang];
  useEffect(() => { storeLang(lang); }, [lang]);
  const firstVisit = (() => { try { return !sessionStorage.getItem("asli-seen"); } catch { return false; } })();
  useFx(motion);
  const [preload, setPreload] = useState<"on" | "out" | "off">(firstVisit && motion && tier !== "C" ? "on" : "off");
  const [progress, setProgress] = useState(1 / 3);

  useEffect(() => { setTier(pickTier(motion)); }, [motion]);

  // Sources: which lists, how old, sample or not. Retried when the connection comes back.
  useEffect(() => {
    if (!online) return;
    const ctl = new AbortController();
    api.sources(ctl.signal).then((s) => { setSources(s); setSourcesError(false); }).catch(() => setSourcesError(true));
    return () => ctl.abort();
  }, [online]);

  useEffect(() => {
    const f = () => setScrolled(scrollY > 24);
    f();
    addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);

  useEffect(() => { setMenu(false); sceneBus.set({ dim: path === "/" ? 1 : 0.3 }); }, [path]);

  // Preloader (M9): real progress, hard cap 900ms, first visit per session only, any key or click skips it.
  const endPreload = useCallback(() => {
    setPreload((p) => (p === "on" ? "out" : p));
    try { sessionStorage.setItem("asli-seen", "1"); } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    if (preload !== "on") return;
    document.fonts?.ready.then(() => setProgress((p) => Math.max(p, 2 / 3)));
    const cap = window.setTimeout(endPreload, MOTION.M9_preloader.capMs);
    const skip = () => endPreload();
    addEventListener("keydown", skip); addEventListener("pointerdown", skip);
    return () => { clearTimeout(cap); removeEventListener("keydown", skip); removeEventListener("pointerdown", skip); };
  }, [preload, endPreload]);
  useEffect(() => {
    if (preload !== "out") return;
    const t = window.setTimeout(() => setPreload("off"), MOTION.M9_preloader.fadeMs);
    return () => clearTimeout(t);
  }, [preload]);
  const onReady = useCallback(() => { setProgress(1); window.setTimeout(endPreload, 120); }, [endPreload]);
  const onTier = useCallback((t: Tier) => setTier(t), []);

  const known = (ROUTES as readonly string[]).includes(path);
  const navItems: [string, string][] = [["/#how", t.navHow], ["/saved", t.navSaved], ["/privacy", t.navPrivacy]];
  const sourceChip = (label: string, ds: DatasetView | undefined) => {
    if (!ds || !ds.loaded) return null;
    const kind = ds.kind ?? (ds.is_sample_data ? "sample" : ds.stale ? "stale" : "official");
    const statusText = kind === "sample" ? t.sourceSample : kind === "stale" ? t.sourceStale : `${t.sourceOfficial}, ${fmtDate(ds.as_of)}`;
    const content = <><Icon name={kind === "official" ? "match" : "unknown"} />{label}: {statusText}</>;
    const href = ds.url ?? undefined;
    return href ? (
      <a className={`source-chip ${kind}`} href={href} target="_blank" rel="noreferrer">{content}</a>
    ) : (
      <span className={`source-chip ${kind}`} role="note">{content}</span>
    );
  };

  return (
    <>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <SceneHost tier={tier} motion={motion} onTier={onTier} onReady={onReady} />
      {preload !== "off" && (
        <div className={`preloader ${preload === "out" ? "out" : ""}`} aria-hidden="true">
          <div className="pl-inner">
            <div className="pl-mark"><Icon name="lens" size={28} />Asli</div>
            <div className="progress"><span style={{ transform: `scaleX(${progress})` }} /></div>
          </div>
        </div>
      )}
      <div className="app">
        <a href="#main" className="sr-only" onFocus={(e) => e.currentTarget.classList.remove("sr-only")} onBlur={(e) => e.currentTarget.classList.add("sr-only")}>{t.skipLink}</a>
        <header className={`header ${scrolled || menu ? "scrolled" : ""}`}>
          <div className="wrap">
            <a href="/" data-link className="wordmark" aria-label="Asli, home"><Icon name="lens" size={24} />Asli</a>
            {sources && (
              <div className="source-chips" aria-label="Data source status">
                {sourceChip(t.sourceSebiLabel, sources.sebi)}
                {sourceChip(t.sourceNseLabel, sources.nse)}
              </div>
            )}
            <button type="button" className="btn icon-btn menu-btn" aria-expanded={menu} aria-controls="nav" aria-label={menu ? t.closeMenu : t.openMenu} onClick={() => setMenu((m) => !m)}>
              <Icon name={menu ? "close" : "menu"} />
            </button>
            <nav id="nav" className={`nav ${menu ? "open" : ""}`} aria-label="Main">
              {navItems.map(([href, label]) => (
                <a key={href} href={href} data-link aria-current={path === href ? "page" : undefined}>{label}</a>
              ))}
              <a href="/#checker" data-link className="nav-cta">{t.navTry}</a>
              <button type="button" className="btn btn-text" onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))} title="Switch language">
                {lang === "en" ? "हिंदी" : "EN"}
              </button>
            </nav>
          </div>
        </header>
        {sources && (
          <div className="sample-row source-chips-mobile" aria-label="Data source status">
            {sourceChip(t.sourceSebiLabel, sources.sebi)}
            {sourceChip(t.sourceNseLabel, sources.nse)}
          </div>
        )}
        <main id="main">
          {path === "/" && <Home sources={sources} sourcesError={sourcesError} online={online} motion={motion} wide={wide} lang={lang} />}
          {path === "/saved" && <Saved online={online} lang={lang} />}
          {path === "/privacy" && <Privacy lang={lang} />}
          {!known && <NotFound />}
        </main>
        <footer className="footer">
          <div className="wrap">
            <div className="foot-brand">
              <a href="/" data-link className="wordmark" aria-label="Asli, home"><Icon name="lens" size={24} />Asli</a>
              <p>{LANDING.footerBlurb}</p>
            </div>
            {LANDING.footerCols.map((c) => (
              <nav key={c.h} className="foot-col" aria-label={c.h}>
                <h2>{c.h}</h2>
                <ul>
                  {c.links.map(([label, href]) => (
                    <li key={label}>{href.startsWith("http") ? <a href={href} target="_blank" rel="noreferrer">{label}</a> : <a href={href} data-link>{label}</a>}</li>
                  ))}
                </ul>
              </nav>
            ))}
            <div className="foot-base">
              <div>
                <p className="small">{t.footerProto}</p>
                <p className="small muted">{t.footerSources}</p>
              </div>
              {!systemReducedMotion() && (
                <button type="button" className="btn btn-text motion-toggle" aria-pressed={!motion} onClick={() => setMotion(!motion)}>
                  {motion ? t.motionOff : t.motionOn}
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
