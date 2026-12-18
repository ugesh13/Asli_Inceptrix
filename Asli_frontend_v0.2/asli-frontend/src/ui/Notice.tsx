import type { ReactNode } from "react";
import { Icon } from "./Icon";

type Tone = "amber" | "coral" | "cyan" | "plain";
const ICON = { amber: "unknown", coral: "warning", cyan: "info", plain: "info" } as const;

/** Inline banner. Never a toast that disappears (DESIGN.md). */
export function Notice({ tone, title, children, actions, icon, live }: {
  tone: Tone; title?: string; children?: ReactNode; actions?: ReactNode; icon?: "offline"; live?: boolean;
}) {
  return (
    <div className={`notice ${tone}`} role={live ? (tone === "coral" ? "alert" : "status") : undefined}>
      <Icon name={icon ?? ICON[tone]} />
      <div>
        {title && <p style={{ fontWeight: 600 }}>{title}</p>}
        {children && <div className="muted" style={{ color: "var(--text)" }}>{children}</div>}
        {actions && <div className="notice-actions">{actions}</div>}
      </div>
    </div>
  );
}
