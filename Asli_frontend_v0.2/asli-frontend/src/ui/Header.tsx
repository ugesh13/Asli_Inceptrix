import { useEffect, useRef, useState } from "react";
import { setLang, useText } from "../env";
import { Icon } from "./Icon";

const MIDDLE = 44; // px from the top to the middle of the bar

export function Wordmark() {
  const { S } = useText();
  return <a href="/" data-link className="wordmark" aria-label={S.home}><img src="/favicon.svg" width="30" height="30" alt="" /><span>Asli</span></a>;
}

/** The bar turns dark over dark sections, marks "How it works" while it is on screen, and offers the checker once it has scrolled away. */
export function Header({ path }: { path: string }) {
  const { lang, S, L } = useText();
  const [menu, setMenu] = useState(false);
  // A few words, so React only redraws when one of them changes. Only the home page has the form, so elsewhere we are past it.
  const [at, setAt] = useState(path === "/" ? "top" : "top past");
  const box = useRef<HTMLElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    const covers = (el: Element | null, y: number) => { const r = el?.getBoundingClientRect(); return !!r && r.top <= y && r.bottom > y; };
    const read = () => {
      raf = 0;
      const form = document.querySelector("[data-testid='input-panel']");
      setAt([
        scrollY > 24 ? "scrolled" : "top",
        [...document.querySelectorAll("[data-dark]")].some((el) => covers(el, MIDDLE)) ? "dark" : "",
        covers(document.getElementById("how"), innerHeight / 2) ? "in-how" : "", // not "how": that is the section's own class
        !form || form.getBoundingClientRect().bottom < MIDDLE ? "past" : "",
      ].join(" "));
    };
    const soon = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon);
    return () => { removeEventListener("scroll", soon); removeEventListener("resize", soon); cancelAnimationFrame(raf); };
  }, [path]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); btn.current?.focus(); } };
    const onOutside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    addEventListener("keydown", onKey); addEventListener("pointerdown", onOutside); addEventListener("focusin", onOutside);
    return () => { removeEventListener("keydown", onKey); removeEventListener("pointerdown", onOutside); removeEventListener("focusin", onOutside); };
  }, [menu]);

  const is = at.split(" "), other = lang === "en" ? "hi" : "en";
  const links: [string, string][] = [["/#how", S.navHow], ["/saved", S.navSaved], ["/privacy", S.navPrivacy]];
  return (
    <header className={`header ${at} ${menu ? "menu-open" : ""}`} ref={box}>
      <div className="bar">
        <Wordmark />
        <button type="button" ref={btn} className="btn btn-text icon-btn menu-btn" aria-expanded={menu} aria-controls="nav" aria-label={menu ? S.closeMenu : S.openMenu} onClick={() => setMenu(!menu)}>
          <Icon name={menu ? "close" : "menu"} size={22} />
        </button>
        <nav id="nav" className="nav" aria-label={S.mainNav} onClick={(e) => { if ((e.target as Element).closest("a")) setMenu(false); }}>
          {links.map(([href, label]) => <a key={href} href={href} data-link aria-current={path === href ? "page" : is.includes("in-how") && href === "/#how" ? "true" : undefined}><span>{label}</span></a>)}
        </nav>
        <button type="button" className="btn btn-text lang-btn" lang={other} onClick={() => setLang(other)}>{lang === "en" ? "हिंदी" : "English"}</button>
        <a href="/#checker" data-link className="btn bar-cta" onClick={() => setMenu(false)}>{L.ctaCheck}</a>
      </div>
    </header>
  );
}
