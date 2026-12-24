import { useEffect } from "react";
import { flushSync } from "react-dom";
import { cleanPath, pathChanged } from "./env";
import { motionAllowed } from "./motion/prefs";
import { scrollToEl, scrollToY } from "./motion/lenis";

/** Moves keyboard and screen-reader focus along with the eye. A mouse user lands in the message box, ready to paste. */
function focusIn(area: Element, field = false) {
  const box = field && matchMedia("(pointer: fine)").matches ? area.querySelector<HTMLElement>("textarea") : null;
  const target = box ?? area.querySelector<HTMLElement>("h1, h2");
  if (!target) return;
  if (!box) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

/** Goes to a page or section of this site without a reload. */
export async function go(href: string) {
  const url = new URL(href, location.href);
  const moved = cleanPath(url.pathname) !== cleanPath(location.pathname);
  const swap = () => {
    // Back should return to the spot the reader left. If the address they leave names a section, browsers jump there instead.
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    history.pushState(null, "", url.pathname + url.search + url.hash);
    pathChanged();
  };
  if (moved && motionAllowed() && "startViewTransition" in document) {
    const turn = document.startViewTransition(() => flushSync(swap));
    turn.ready.catch(() => {}); // the animation is dropped when the reader is quicker than it; the page still changes
    await turn.updateCallbackDone.catch(() => {});
  } else if (moved) flushSync(swap);
  else if (url.hash !== location.hash) swap();

  const section = url.hash ? document.getElementById(url.hash.slice(1)) : null;
  if (section) { scrollToEl(section, motionAllowed() && !moved); focusIn(section, section.id === "checker"); }
  else { scrollToY(0, false); if (moved) focusIn(document.getElementById("main")!); }
}

/** Every <a data-link> uses go(). Opening in a new tab or window keeps working as usual. */
export function useLinks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[data-link]");
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      void go(a.href);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}
