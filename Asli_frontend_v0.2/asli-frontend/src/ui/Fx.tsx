import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

/**
 * v3 interaction layer. One delegated pointer listener drives every `.tilt` card (3D tilt + cursor
 * sheen) and the hero's floating layers. Skipped on touch devices and when motion is off.
 */
export function useFx(motion: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (!motion || matchMedia("(pointer: coarse)").matches) {
      root.style.removeProperty("--px"); root.style.removeProperty("--py");
      return;
    }
    let raf = 0;
    let last: PointerEvent | null = null;
    let active: HTMLElement | null = null;
    const reset = (el: HTMLElement) => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); el.classList.remove("is-tilting"); };
    const frame = () => {
      raf = 0;
      const e = last; if (!e) return;
      root.style.setProperty("--px", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty("--py", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(".tilt") ?? null;
      if (active && active !== el) reset(active);
      active = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const max = Number(el.dataset.tilt ?? 7);
      el.style.setProperty("--ry", `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.classList.add("is-tilting");
    };
    const onMove = (e: PointerEvent) => { last = e; if (!raf) raf = requestAnimationFrame(frame); };
    const onLeave = () => { if (active) reset(active); active = null; };
    addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
      if (active) reset(active);
    };
  }, [motion]);
}

/** Adds `.in` once the element scrolls into view. CSS only hides `.reveal` while motion is on. */
export function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }:
  { as?: ElementType; delay?: number; className?: string; children: ReactNode } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (!("IntersectionObserver" in window)) { setSeen(true); return; }
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${seen ? "in" : ""} ${className}`} style={{ "--d": `${delay}ms` } as React.CSSProperties} {...rest}>{children}</Tag>;
}

/** Counts up from 0 when scrolled into view. Shows the final number at once if motion is off. */
export function Counter({ to, motion, suffix = "" }: { to: number; motion: boolean; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(motion ? 0 : to);
  useEffect(() => {
    if (!motion) { setV(to); return; }
    const el = ref.current; if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver((en) => {
      if (!en.some((x) => x.isIntersecting)) return;
      io.disconnect();
      const t0 = performance.now(), D = 1400;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / D);
        setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to, motion]);
  return <span ref={ref} className="tnum">{v}{suffix && <small>{suffix}</small>}</span>;
}
