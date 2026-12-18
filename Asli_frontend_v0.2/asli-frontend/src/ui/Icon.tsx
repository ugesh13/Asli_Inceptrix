type Name = "match" | "warning" | "unknown" | "lens" | "info" | "offline" | "copy" | "menu" | "close";

/** In-house outline icons, 20px, 1.5px stroke (DESIGN.md section 5). */
export function Icon({ name, size = 20, label }: { name: Name; size?: number; label?: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" {...a11y} focusable="false">
      {name === "match" && (<><circle cx="10" cy="10" r="8" {...p} /><path d="M6.5 10.2l2.4 2.4 4.8-5" {...p} /></>)}
      {name === "warning" && (<><path d="M10 2.5l8 14H2z" {...p} /><path d="M10 8v4" {...p} /><path d="M10 14.6v.1" {...p} strokeWidth={2} /></>)}
      {name === "unknown" && (<><circle cx="10" cy="10" r="8" {...p} /><path d="M7.8 7.6a2.3 2.3 0 114 1.6c-.9.6-1.8 1.1-1.8 2.3" {...p} /><path d="M10 14.4v.1" {...p} strokeWidth={2} /></>)}
      {name === "lens" && (<><circle cx="8.5" cy="8.5" r="5.5" {...p} strokeWidth={2} /><path d="M12.6 12.6l4.4 4.4" {...p} strokeWidth={2} /></>)}
      {name === "info" && (<><circle cx="10" cy="10" r="8" {...p} /><path d="M10 9v5" {...p} /><path d="M10 6.2v.1" {...p} strokeWidth={2} /></>)}
      {name === "offline" && (<><path d="M2.5 7.5a11 11 0 0115 0M5 10.5a7 7 0 0110 0M7.6 13.4a3 3 0 014.8 0" {...p} /><path d="M3 3l14 14" {...p} /></>)}
      {name === "copy" && (<><rect x="6.5" y="6.5" width="10" height="10" rx="2" {...p} /><path d="M13.5 6.5V5a1.5 1.5 0 00-1.5-1.5H5A1.5 1.5 0 003.5 5v7A1.5 1.5 0 005 13.5h1.5" {...p} /></>)}
      {name === "menu" && (<path d="M3 6h14M3 10h14M3 14h14" {...p} />)}
      {name === "close" && (<path d="M5 5l10 10M15 5L5 15" {...p} />)}
    </svg>
  );
}
