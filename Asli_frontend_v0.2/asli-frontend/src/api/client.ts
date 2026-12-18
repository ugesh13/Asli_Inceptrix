import type { ApiErrorBody, CheckResponse, SourcesResponse, StoredCheck } from "./types";

export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";
const TIMEOUT_MS = 20_000;
const IMAGE_TIMEOUT_MS = 60_000;

/** One error type for the whole UI. `kind` decides which state the UI shows. */
export class AsliError extends Error {
  constructor(
    public kind: "http" | "network" | "timeout" | "offline" | "aborted",
    message: string,
    public status = 0,
    public code = "",
    public requestId: string | null = null,
    public retryAfter = 0,
    public details: { field: string; problem: string }[] = [],
  ) {
    super(message);
  }
}

async function toError(res: Response): Promise<AsliError> {
  let body: ApiErrorBody | null = null;
  try { body = (await res.json()) as ApiErrorBody; } catch { /* non-JSON error */ }
  const e = body?.error;
  const retry = Number(res.headers.get("Retry-After") ?? 0) || 0;
  return new AsliError("http", e?.message ?? `Request failed (${res.status}).`, res.status, e?.code ?? "",
    e?.request_id ?? res.headers.get("X-Request-ID"), retry, e?.details ?? []);
}

async function request<T>(path: string, init: RequestInit = {}, signal?: AbortSignal, timeout = TIMEOUT_MS): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new AsliError("offline", "You're offline.");
  }
  const ctl = new AbortController();
  let timedOut = false;
  const t = setTimeout(() => { timedOut = true; ctl.abort(); }, timeout);
  const onAbort = () => ctl.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctl.signal });
    if (!res.ok) throw await toError(res);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof AsliError) throw err;
    if (timedOut) throw new AsliError("timeout", "The check took too long.");
    if (signal?.aborted) throw new AsliError("aborted", "Cancelled.");
    throw new AsliError(navigator.onLine === false ? "offline" : "network", "Couldn't reach the checking service.");
  } finally {
    clearTimeout(t);
    signal?.removeEventListener("abort", onAbort);
  }
}

export const api = {
  sources: (signal?: AbortSignal) => request<SourcesResponse>("/v1/sources", {}, signal),

  checkText: (text: string, store: boolean, signal?: AbortSignal) =>
    request<CheckResponse>("/v1/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, store_with_consent: store }),
    }, signal),

  /** XHR instead of fetch so the UI can show real upload progress on slow networks. */
  checkImage(file: File, store: boolean, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<CheckResponse> {
    return new Promise((resolve, reject) => {
      if (navigator.onLine === false) { reject(new AsliError("offline", "You're offline.")); return; }
      const xhr = new XMLHttpRequest();
      const fd = new FormData();
      fd.append("file", file);
      fd.append("store_with_consent", store ? "true" : "false");
      xhr.open("POST", API_BASE + "/v1/check/image");
      xhr.timeout = IMAGE_TIMEOUT_MS;
      xhr.responseType = "text";
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      xhr.onload = () => {
        let body: unknown = null;
        try { body = JSON.parse(xhr.responseText); } catch { /* ignore */ }
        if (xhr.status >= 200 && xhr.status < 300) { resolve(body as CheckResponse); return; }
        const e = (body as ApiErrorBody | null)?.error;
        reject(new AsliError("http", e?.message ?? `Request failed (${xhr.status}).`, xhr.status, e?.code ?? "",
          e?.request_id ?? xhr.getResponseHeader("X-Request-ID"), Number(xhr.getResponseHeader("Retry-After") ?? 0) || 0, e?.details ?? []));
      };
      xhr.onerror = () => reject(new AsliError(navigator.onLine === false ? "offline" : "network", "Couldn't reach the checking service."));
      xhr.ontimeout = () => reject(new AsliError("timeout", "The check took too long."));
      xhr.onabort = () => reject(new AsliError("aborted", "Cancelled."));
      signal?.addEventListener("abort", () => xhr.abort());
      xhr.send(fd);
    });
  },

  getCheck: (id: string, token: string, signal?: AbortSignal) =>
    request<StoredCheck>(`/v1/checks/${encodeURIComponent(id)}`, { headers: { "X-Access-Token": token } }, signal),

  deleteCheck: (id: string, token: string) =>
    request<{ deleted: true }>(`/v1/checks/${encodeURIComponent(id)}`, { method: "DELETE", headers: { "X-Access-Token": token } }),
};

/** Plain-language message for every failure the UI can meet (prompt section 9). */
export function describeError(e: unknown): { title: string; body: string } {
  if (!(e instanceof AsliError)) return { title: "Something went wrong on our side.", body: "Try again in a moment." };
  switch (e.kind) {
    case "offline": return { title: "You're offline.", body: "Your message is still here. Connect to the internet and press Check again." };
    case "timeout": return { title: "This is taking too long.", body: "Your connection may be slow. Your message is still here, so you can try again." };
    case "network": return { title: "Can't reach the checking service.", body: "It may be down or your connection dropped. Your message is still here, so you can try again." };
    case "aborted": return { title: "Cancelled.", body: "Nothing was checked." };
  }
  switch (e.status) {
    case 413: return { title: "That's too big to check.", body: "Paste just the tip, or use a smaller screenshot (under 5 MB)." };
    case 415: return { title: "That file type isn't supported.", body: "Use a PNG, JPG or WebP screenshot." };
    case 429: return { title: "You've checked a lot in a short time.", body: "" };
    case 503:
      if (e.code === "image_reading_unavailable") return { title: "Reading screenshots is switched off right now.", body: "Paste the message text instead." };
      return { title: "The checking service is busy or down.", body: "Try again in a minute." };
    case 400: case 422: return { title: "We couldn't read that request.", body: e.message };
    default: return { title: "Something went wrong on our side.", body: "Try again in a moment." };
  }
}
