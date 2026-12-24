import { useEffect, useRef, useState } from "react";
import { useText } from "../env";
import { Icon } from "./Icon";

/** Copies text and shows a tick once the browser has really done it, or an honest message if it refuses. */
export function useCopy() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      timer.current = window.setTimeout(() => setState("idle"), 2500);
    } catch { setState("failed"); }
  };
  return { state, copy };
}

export function CopyButton({ text, what }: { text: string; what: string }) {
  const { S } = useText();
  const { state, copy } = useCopy();
  return (
    <button type="button" className={`btn copy-btn ${state}`} onClick={() => void copy(text)} aria-label={state === "idle" ? S.copyLabel(what) : undefined}>
      <Icon name={state === "copied" ? "tick" : "copy"} />
      <span aria-live="polite">{state === "copied" ? S.copied : state === "failed" ? S.copyFailed : S.copyBtn}</span>
    </button>
  );
}
