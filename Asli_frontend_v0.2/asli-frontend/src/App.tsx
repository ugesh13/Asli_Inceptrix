import { useCallback, useEffect, useState } from "react";
import type { Tier } from "./scene/config";
import { RosetteArt } from "./scene/Poster";
import { SceneHost } from "./scene/SceneHost";
import { pickTier } from "./scene/tier";
import { useMotionAllowed } from "./motion/prefs";
import { useOnline, usePath, useTall, useText, whenQuiet } from "./env";
import { useLinks } from "./nav";
import { PAGES, routeOf } from "./site";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { Footer } from "./ui/Footer";
import { useFx } from "./ui/Fx";
import { Header } from "./ui/Header";
import { useSources } from "./ui/SourceChips";
import { Home } from "./views/Home";
import { NotFound } from "./views/NotFound";
import { Privacy } from "./views/Privacy";
import { Saved } from "./views/Saved";
import { useCheck } from "./views/useCheck";

export function App({ ssrPath }: { ssrPath: string }) {
  const path = usePath(ssrPath), route = routeOf(path);
  const { lang, S } = useText();
  const online = useOnline(), motion = useMotionAllowed(), tall = useTall();
  const { sources, failed } = useSources(online);
  const check = useCheck();
  const [tier, setTier] = useState<Tier>("C"); // decided after mount; the HTML poster shows until then
  const [ready, setReady] = useState(false);
  useLinks();
  useFx(motion);
  // Not before the page is quiet: when a link has just started the browser, asking for the graphics chip can block for long.
  useEffect(() => whenQuiet(() => setTier(pickTier(motion))), [motion]);
  const onTier = useCallback((t: Tier) => setTier(t), []);
  useEffect(() => { document.title = PAGES[route][lang].title; }, [route, lang]);
  // Drawn once more, now with what was typed before this code arrived. A button pressed that early can do its job (boot.ts).
  useEffect(() => { if (ready) dispatchEvent(new Event("asli:ready")); else setReady(true); }, [ready]);

  return (
    <>
      <RosetteArt />
      {route === "/" && <SceneHost tier={tier} motion={motion} onTier={onTier} />}
      <div className="app">
        <a href={route === "/" ? "#checker" : "#main"} data-link className="skip">{route === "/" ? S.skipChecker : S.skipMain}</a>
        <Header path={path} />
        <main id="main" tabIndex={-1}>
          <ErrorBoundary key={route}>
            {route === "/" ? <Home c={check} sources={sources} failed={failed} online={online} scrub={motion && tall} />
              : route === "/saved" ? <Saved online={online} />
              : route === "/privacy" ? <Privacy sources={sources} /> : <NotFound />}
          </ErrorBoundary>
        </main>
        <Footer motion={motion} />
      </div>
    </>
  );
}
