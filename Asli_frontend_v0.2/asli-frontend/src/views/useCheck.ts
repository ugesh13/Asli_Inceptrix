import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { CheckResponse } from "../api/types";
import { api, asError, type AsliError } from "../api/client";
import { sceneBus } from "../scene/bus";
import { scrollToEl } from "../motion/lenis";
import { motionAllowed } from "../motion/prefs";

export const MAX_CHARS = 4000;
const MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const SLOW_MS = 4000;

export type Mode = "text" | "image";
/** What started a check: the form, one of the examples, or a button further down the page. */
export type From = "form" | "warning" | "match" | "unknown" | "how" | "signs";
export interface Done { res: CheckResponse; message: string | null; example: boolean; at: string }

const el = (id: string) => document.getElementById(id);
/** Draws a change right now, so that what follows can find it on the page. Waiting a frame or two is not enough on a busy phone. */
const draw = (change: () => void) => flushSync(change);

/**
 * Everything the checker knows. It lives in App, so reading the Privacy page and coming back loses neither
 * the message nor the result. Nothing here is written to storage.
 */
export function useCheck() {
  const [mode, setModeRaw] = useState<Mode>("text");
  const [text, setTextRaw] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<"type" | "size" | null>(null);
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState<From | null>(null);
  const [slow, setSlow] = useState(false);
  const [upload, setUpload] = useState<number | null>(null);
  const [error, setError] = useState<AsliError | null>(null);
  const [retryLeft, setRetryLeft] = useState(0);
  const [nudge, setNudge] = useState(false); // sent with nothing in the box
  const [paste, setPaste] = useState<"denied" | "empty" | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [kept, setKept] = useState(false); // the access token of a saved check is safe, or the check is deleted
  const [gate, setGate] = useState(false); // tried to move on while it wasn't
  const abort = useRef<AbortController | null>(null);

  const empty = mode === "text" ? !text.trim() : !file;
  const tooLong = mode === "text" && text.length > MAX_CHARS;

  // On a slow connection people paste before this code has loaded. Take over what they already put in the form.
  useEffect(() => {
    const box = el("tip-text") as HTMLTextAreaElement | null;
    if (box?.value) setTextRaw(box.value);
    if (document.querySelector<HTMLInputElement>(".consent input")?.checked) setConsent(true);
  }, []);

  // Seconds until the server accepts another check, from its Retry-After header.
  useEffect(() => {
    if (retryLeft <= 0) return;
    const t = setTimeout(() => setRetryLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [retryLeft]);

  useEffect(() => {
    if (!running) { setSlow(false); return; }
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [running]);

  /** Clears old messages, except "wait N seconds": that one is true until the time is up. */
  const quiet = () => { if (retryLeft <= 0) setError(null); setNudge(false); setPaste(null); };
  const setText = (t: string) => { setTextRaw(t); if (!running) quiet(); };
  const setMode = (m: Mode) => { setModeRaw(m); setFileError(null); quiet(); };
  /** Back to the text box, for people whose screenshot can't be used. */
  const toText = () => { draw(() => setMode("text")); el("tip-text")?.focus(); };

  const pickFile = (f: File | null | undefined) => {
    if (!f) return;
    quiet();
    const bad = !IMAGE_TYPES.includes(f.type) ? "type" : f.size > MAX_BYTES ? "size" : null;
    setFileError(bad);
    setFile(bad ? null : f);
  };
  const removeFile = () => { draw(() => { setFile(null); setFileError(null); quiet(); }); el("tip-file")?.focus(); };

  const pasteText = async () => {
    quiet();
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) { setPaste("empty"); return; }
      setTextRaw(t.slice(0, MAX_CHARS + 500));
      el("tip-text")?.focus();
    } catch { setPaste("denied"); }
  };

  const bringUp = (target: Element | null) => target?.scrollIntoView({ block: "center", behavior: motionAllowed() ? "smooth" : "auto" });

  /** False while a saved check's access token would be lost by moving on: we show it only once. */
  const mayMoveOn = () => {
    if (!done?.res.stored || kept) return true;
    draw(() => setGate(true));
    bringUp(el("saved-card"));
    el("saved-keep")?.focus({ preventScroll: true });
    return false;
  };

  const run = async (message: string | null, from: From) => {
    if (abort.current || !mayMoveOn()) return;
    if (retryLeft > 0) { bringUp(document.querySelector(".dock .notice")); return; }
    const ctl = abort.current = new AbortController();
    const example = from !== "form";
    quiet();
    setRunning(from);
    setUpload(message === null ? 0 : null);
    sceneBus.set({ state: "loading", outcomes: [] });
    try {
      // An example is never saved, even when the box is ticked: it isn't the person's own check.
      const res = message !== null ? await api.checkText(message, consent && !example, ctl.signal) : await api.checkImage(file!, consent, setUpload, ctl.signal);
      draw(() => { setDone({ res, message, example, at: new Date().toISOString() }); setKept(false); setGate(false); setRunning(null); setUpload(null); });
      sceneBus.set({ state: "result", outcomes: [...res.results.map((r) => r.outcome), ...(res.wording?.length ? ["warning" as const] : [])] });
      const result = el("result"); // not there when the person has gone to another page meanwhile
      if (result) scrollToEl(result, motionAllowed());
      el("verdict-heading")?.focus({ preventScroll: true });
    } catch (e) {
      sceneBus.set({ state: "idle", outcomes: [] });
      const err = asError(e);
      if (err.kind !== "aborted") {
        draw(() => { setError(err); if (err.status === 429) setRetryLeft(Math.max(1, err.retryAfter || 30)); setRunning(null); setUpload(null); });
        bringUp(document.querySelector(".dock .notice"));
      }
    } finally {
      abort.current = null;
      setRunning(null); setUpload(null);
    }
  };

  const submit = () => {
    if (running) return;
    if (empty) { setNudge(true); el(mode === "text" ? "tip-text" : "tip-file")?.focus(); return; }
    if (tooLong) { el("tip-text")?.focus(); return; }
    void run(mode === "text" ? text : null, "form");
  };
  const runExample = (message: string, from: From) => {
    if (running || !mayMoveOn()) return;
    setModeRaw("text"); setTextRaw(message);
    void run(message, from);
  };
  const again = () => {
    if (!mayMoveOn()) return;
    draw(() => { setDone(null); setTextRaw(""); setFile(null); setFileError(null); setConsent(false); setModeRaw("text"); quiet(); });
    sceneBus.set({ state: "idle", outcomes: [] });
    const form = el("checker");
    if (form) scrollToEl(form, motionAllowed());
    el("tip-text")?.focus({ preventScroll: true });
  };

  return {
    mode, setMode, toText, text, setText, clear: () => { setText(""); el("tip-text")?.focus(); }, empty, tooLong,
    file, fileError, pickFile, removeFile, pasteText, paste, consent, setConsent, nudge,
    running, slow, upload, error, retryLeft, submit, runExample, cancel: () => abort.current?.abort(),
    done, again, gate, keep: () => { setKept(true); setGate(false); }, unkeep: () => setKept(false),
  };
}
export type Check = ReturnType<typeof useCheck>;
