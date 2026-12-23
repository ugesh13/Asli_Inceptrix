import { useCallback, useEffect, useState } from "react";
import type { DatasetView, SourcesResponse } from "./api/types";
import { api } from "./api/client";
import type { Tier } from "./scene/config";
import { pickTier } from "./scene/tier";
import { SceneHost } from "./scene/SceneHost";
import { motionAllowed, setMotion, systemReducedMotion, useMotionAllowed } from "./motion/prefs";
import { scrollToEl, scrollTop } from "./motion/lenis";
import { Icon } from "./ui/Icon";
import { useFx } from "./ui/Fx";
import { Home } from "./views/Home";
import { Saved } from "./views/Saved";
import { Privacy } from "./views/Privacy";
import { NotFound } from "./views/NotFound";
import { fmtDate } from "./views/labels";
import { LANDING } from "./views/landingCopy";
import { STRINGS, type Lang } from "./i18n";
import { navigate, setLang, useLang, useOnline, usePath, useTall } from "./env";

/** Same-site links change the page without a reload; #hash links scroll to their section. */
function useLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[data-link]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      const moved = url.pathname !== location.pathname;
      if (moved || url.hash !== location.hash) navigate(url.pathname + url.search + url.hash);
      // after a page change React needs a frame to draw the section we are scrolling to
      const go = () => { const el = url.hash && document.querySelector(url.hash); if (el) scrollToEl(el); else scrollTop(); };
      if (moved) requestAnimationFrame(() => requestAnimationFrame(go)); else go();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}

/** Which list, how old, and whether it is made-up sample data. Always visible near the top. */
export function SourceChips({ sources, failed, lang }: { sources: SourcesResponse | null; failed: boolean; lang: Lang }) {
  const t = STRINGS[lang];
  const chip = (label: string, ds: DatasetView | undefined) => {
    const kind = !ds?.loaded ? "loading" : ds.kind ?? (ds.is_sample_data ? "sample" : ds.stale ? "stale" : "official");
    const status = kind === "loading" ? (failed ? t.sourceUnknown : t.sourceLoading) : kind === "sample" ? t.sourceSample : kind === "stale" ? t.sourceStale : `${t.sourceOfficial}, ${fmtDate(ds!.as_of)}`;
    const body = <><Icon name={kind === "official" ? "match" : "unknown"} />{label}: {status}</>;
    return ds?.url ? <a className={`source-chip ${kind}`} href={ds.url} target="_blank" rel="noreferrer">{body}</a> : <span className={`source-chip ${kind}`}>{body}</span>;
  };
  return <ul className="sources-line" aria-label={t.sourcesAria}><li>{chip(t.sourceSebiLabel, sources?.sebi)}</li><li>{chip(t.sourceNseLabel, sources?.nse)}</li></ul>;
}

export function App({ ssrPath }: { ssrPath: string }) {
  const path = usePath(ssrPath);
  const online = useOnline();
  const motion = useMotionAllowed();
  const tall = useTall();
  const lang = useLang();
  const t = STRINGS[lang], L = LANDING[lang];
  const [tier, setTier] = useState<Tier>("C"); // decided after mount; the HTML poster shows until then
  const [canToggle, setCanToggle] = useState(true);
  const [sources, setSources] = useState<SourcesResponse | null>(null);
  const [sourcesError, setSourcesError] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useLinks();
  useFx(motion);

  useEffect(() => { setTier(pickTier(motionAllowed())); setCanToggle(!systemReducedMotion()); }, [motion]);
  const onTier = useCallback((x: Tier) => setTier(x), []);

  useEffect(() => {
    if (!online) return;
    const ctl = new AbortController();
    api.sources(ctl.signal).then((s) => { setSources(s); setSourcesError(false); }).catch(() => { if (!ctl.signal.aborted) setSourcesError(true); });
    return () => ctl.abort();
  }, [online]);

  useEffect(() => {
    const f = () => setScrolled(scrollY > 24);
    f(); addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, []);

  useEffect(() => {
    setMenu(false);
    document.title = path === "/saved" ? "Saved check | Asli" : path === "/privacy" ? "Privacy | Asli" : path === "/" ? "Asli: check the tip before you pay" : "Page not found | Asli";
  }, [path]);
  useEffect(() => {
    if (!menu) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [menu]);

  const nav: [string, string][] = [["/#how", t.navHow], ["/saved", t.navSaved], ["/privacy", t.navPrivacy]];
  return (
    <>
      {path === "/" && <SceneHost tier={tier} motion={motion} onTier={onTier} />}
      <div className="app">
        <a href="#main" className="skip">{t.skipLink}</a>
        <header className={`header ${scrolled || menu ? "scrolled" : ""}`}>
          <div className="bar">
            <a href="/" data-link className="wordmark" aria-label="Asli, home"><img src="/favicon.svg" width="30" height="30" alt="" /><span>Asli</span></a>
            <button type="button" className="btn icon-btn menu-btn" aria-expanded={menu} aria-controls="nav" aria-label={menu ? t.closeMenu : t.openMenu} onClick={() => setMenu((m) => !m)}>
              <Icon name={menu ? "close" : "menu"} />
            </button>
            <nav id="nav" className={`nav ${menu ? "open" : ""}`} aria-label="Main">
              {nav.map(([href, label]) => <a key={href} href={href} data-link onClick={() => setMenu(false)} aria-current={path === href ? "page" : undefined}>{label}</a>)}
              <button type="button" className="btn btn-text" lang={lang === "en" ? "hi" : "en"} onClick={() => setLang(lang === "en" ? "hi" : "en")}>{lang === "en" ? "हिंदी" : "English"}</button>
              <a href="/#checker" data-link className="nav-cta" onClick={() => setMenu(false)}>{L.ctaCheck}</a>
            </nav>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {path === "/" ? <Home sources={sources} sourcesError={sourcesError} online={online} motion={motion} scrub={motion && tall} lang={lang} />
            : path === "/saved" ? <Saved online={online} lang={lang} />
            : path === "/privacy" ? <Privacy lang={lang} /> : <NotFound />}
        </main>
        <footer className="footer">
          <div className="wrap">
            <div className="foot-brand">
              <a href="/" data-link className="wordmark" aria-label="Asli, home"><img src="/favicon.svg" width="30" height="30" alt="" /><span>Asli</span></a>
              <p>{L.footerBlurb}</p>
            </div>
            {L.footerCols.map((c) => (
              <nav key={c.h} className="foot-col" aria-label={c.h}>
                <h2>{c.h}</h2>
                <ul>{c.links.map(([label, href]) => <li key={label}>{href.startsWith("http") ? <a href={href} target="_blank" rel="noreferrer">{label}</a> : <a href={href} data-link>{label}</a>}</li>)}</ul>
              </nav>
            ))}
            <div className="foot-base">
              <div><p className="small">{t.footerProto}</p><p className="small muted">{t.footerSources}</p></div>
              {canToggle && <button type="button" className="btn btn-text motion-toggle" aria-pressed={!motion} onClick={() => setMotion(!motion)}>{motion ? t.motionOff : t.motionOn}</button>}
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
