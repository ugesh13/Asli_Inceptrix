import { useEffect } from "react";

/** One pointer listener drives every `.tilt` surface: it leans toward the cursor and catches the light. */
export function useFx(motion: boolean) {
  useEffect(() => {
    if (!motion || matchMedia("(pointer: coarse)").matches) return;
    let raf = 0, last: PointerEvent | null = null, active: HTMLElement | null = null;
    const reset = () => { if (!active) return; active.style.removeProperty("--rx"); active.style.removeProperty("--ry"); active.classList.remove("is-tilting"); active = null; };
    const frame = () => {
      raf = 0;
      const el = (last?.target as HTMLElement | null)?.closest?.<HTMLElement>(".tilt") ?? null;
      if (active !== el) reset();
      if (!el || !last) return;
      active = el;
      const r = el.getBoundingClientRect(), x = (last.clientX - r.left) / r.width, y = (last.clientY - r.top) / r.height, max = Number(el.dataset.tilt ?? 6);
      el.style.setProperty("--ry", `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.classList.add("is-tilting");
    };
    const onMove = (e: PointerEvent) => { last = e; if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => { removeEventListener("pointermove", onMove); document.documentElement.removeEventListener("pointerleave", reset); cancelAnimationFrame(raf); reset(); };
  }, [motion]);
}
