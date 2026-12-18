import { useState } from "react";
import { Icon } from "./Icon";

/** Optimistic copy: says "Copied" at once, rolls back to an honest message if the browser refuses. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    setState("copied");
    try { await navigator.clipboard.writeText(text); }
    catch { setState("failed"); return; }
    window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button type="button" className="btn" onClick={copy} aria-label={`Copy ${label}`} style={{ flex: "none" }}>
      <Icon name="copy" />
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select and copy it yourself" : "Copy"}</span>
    </button>
  );
}
