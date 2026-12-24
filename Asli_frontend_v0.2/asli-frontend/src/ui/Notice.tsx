import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type NoticeTone = "amber" | "coral" | "info";
const ICON: Record<NoticeTone, IconName> = { amber: "unknown", coral: "warning", info: "info" };

/** A tinted slip in the flow of the page. It never floats and never disappears by itself. */
export function Notice({ tone, title, children, actions, icon, live }: {
  tone: NoticeTone; title?: string; children?: ReactNode; actions?: ReactNode; icon?: IconName; live?: boolean;
}) {
  return (
    <div className={`notice ${tone}`} role={live ? (tone === "coral" ? "alert" : "status") : undefined}>
      <Icon name={icon ?? ICON[tone]} />
      <div>
        {title && <p className="notice-title">{title}</p>}
        {children && <div className="notice-body">{children}</div>}
        {actions && <div className="notice-actions">{actions}</div>}
      </div>
    </div>
  );
}
