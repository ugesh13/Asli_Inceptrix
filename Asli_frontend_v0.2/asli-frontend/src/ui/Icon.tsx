import type { ReactNode } from "react";

export type IconName = "match" | "warning" | "unknown" | "info" | "offline" | "menu" | "close" | "id" | "person" | "phone" | "chart" | "rupee"
  | "copy" | "tick" | "clipboard" | "erase" | "image" | "share" | "download" | "print" | "trash" | "external" | "bookmark" | "key";

const dot = (d: string) => <path d={d} strokeWidth={2.2} />;

/** In-house outline icons on a 20px grid with a 1.5px line (DESIGN.md). The first three carry the result. */
const ART: Record<IconName, ReactNode> = {
  match: <><circle cx="10" cy="10" r="8" /><path d="M6.5 10.2l2.4 2.4 4.8-5" /></>,
  warning: <><path d="M10 2.5l8 14H2z" /><path d="M10 8v4" />{dot("M10 14.4v.1")}</>,
  unknown: <><circle cx="10" cy="10" r="8" /><path d="M7.8 7.6a2.3 2.3 0 114 1.6c-.9.6-1.8 1.1-1.8 2.3" />{dot("M10 14.2v.1")}</>,
  info: <><circle cx="10" cy="10" r="8" /><path d="M10 9.2v4.6" />{dot("M10 6.3v.1")}</>,
  offline: <><path d="M2.5 7.5a11 11 0 0115 0M5 10.5a7 7 0 0110 0M7.6 13.4a3 3 0 014.8 0" /><path d="M3 3l14 14" /></>,
  menu: <path d="M3 6h14M3 10h14M3 14h14" />,
  close: <path d="M5 5l10 10M15 5L5 15" />,
  id: <><rect x="2" y="4" width="16" height="12" rx="2" /><circle cx="7" cy="9" r="1.7" /><path d="M4.3 13.4c.5-1.3 1.5-1.9 2.7-1.9s2.2.6 2.7 1.9M12.2 8.2h3.2M12.2 11.4h3.2" /></>,
  person: <><circle cx="10" cy="6.8" r="3.3" /><path d="M3.8 16.8c.8-3.3 3.1-4.9 6.2-4.9s5.4 1.6 6.2 4.9" /></>,
  phone: <path d="M6.6 3H4.4A1.4 1.4 0 003 4.5C3.4 11.3 8.7 16.6 15.5 17a1.4 1.4 0 001.5-1.4v-2.2l-3.6-1.5-1.6 1.7a10.4 10.4 0 01-5.4-5.4l1.7-1.6z" />,
  chart: <><path d="M3 3v14h14" /><path d="M6 12.5l3.2-3.6 2.6 2.2L16.5 6" /></>,
  rupee: <path d="M5.5 3.5h9M5.5 7.2h9M5.5 3.5h3a3.7 3.7 0 010 7.4h-3l6 5.6" />,
  copy: <><rect x="6.5" y="6.5" width="10" height="10" rx="2" /><path d="M13.5 6.5V5A1.5 1.5 0 0012 3.5H5A1.5 1.5 0 003.5 5v7A1.5 1.5 0 005 13.5h1.5" /></>,
  tick: <path d="M4 10.6l4 4 8-9" strokeWidth={2} />,
  clipboard: <><path d="M7.2 4H5.5A1.5 1.5 0 004 5.5v10A1.5 1.5 0 005.5 17h9a1.5 1.5 0 001.5-1.5v-10A1.5 1.5 0 0014.5 4h-1.7" /><rect x="7.2" y="2.5" width="5.6" height="3.4" rx="1" /><path d="M7.3 9.8h5.4M7.3 12.9h3.4" /></>,
  erase: <path d="M7.3 15.5l-4-4a1.4 1.4 0 010-2l5.7-5.7a1.4 1.4 0 012 0l4.2 4.2a1.4 1.4 0 010 2l-5.5 5.5zM7.3 15.5H17M6.2 6.7l6.1 6.1" />,
  image: <><rect x="2.5" y="3.5" width="15" height="13" rx="2" /><circle cx="7" cy="8" r="1.4" /><path d="M2.8 14.5l4-3.6 3 2.5 3.2-3.4 4.2 4" /></>,
  share: <><circle cx="15" cy="4.5" r="2.2" /><circle cx="5" cy="10" r="2.2" /><circle cx="15" cy="15.5" r="2.2" /><path d="M7 9l6-3.4M7 11l6 3.4" /></>,
  download: <path d="M10 3v9.5M6 8.8l4 4 4-4M3.5 16.5h13" />,
  print: <><path d="M5.5 7V3h9v4M5.5 14H4a1.5 1.5 0 01-1.5-1.5v-4A1.5 1.5 0 014 7h12a1.5 1.5 0 011.5 1.5v4A1.5 1.5 0 0116 14h-1.5" /><path d="M5.5 11.5h9V17h-9z" /></>,
  trash: <path d="M3.5 5.5h13M8 5.5V3.3h4v2.2M5.2 5.5l.8 11.2h8l.8-11.2M8.3 8.7v4.8M11.7 8.7v4.8" />,
  external: <path d="M8 4H4.5v11.5H16V12M11.5 3.5h5v5M16.2 3.8L9.5 10.5" />,
  bookmark: <path d="M5 3h10v14l-5-3.6L5 17z" />,
  key: <><circle cx="6.5" cy="13.5" r="3.5" /><path d="M9 11l7.5-7.5M13.2 6.8l2.3 2.3" /></>,
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ART[name]}</svg>
  );
}
