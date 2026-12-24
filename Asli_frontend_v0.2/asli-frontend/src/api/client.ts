import type { ApiErrorBody, CheckResponse, SourcesResponse, StoredCheck } from "./types";
import type { Strings } from "../i18n";

export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? "";
const TIMEOUT_MS = 20_000;
const IMAGE_TIMEOUT_MS = 60_000;

/** One error type for the whole UI. `message` is for developers; people see the text errorText() picks. */
export class AsliError extends Error {
  constructor(
    public kind: "http" | "network" | "timeout" | "offline" | "aborted",
    message: string,
    public status = 0,
    public code = "",
    public requestId: string | null = null,
    public retryAfter = 0,
  ) {
    super(message);
  }
}
export const asError = (e: unknown): AsliError => (e instanceof AsliError ? e : new AsliError("http", String(e), 500));

/** The plain-language message for every failure a person can meet, in their language. */
export function errorText(e: AsliError, S: Strings): { title: string; body: string } {
  const E = S.errors;
  if (e.kind === "offline") return E.offline;
  if (e.kind === "timeout") return E.timeout;
  if (e.kind === "network") return E.network;
  switch (e.status) {
    case 400: case 422: return E.badRequest;
    case 413: return E.tooBig;
    case 415: return E.badType;
    case 429: return { title: E.tooMany.title, body: S.retryIn(e.retryAfter || 30) };
    case 503: return e.code === "image_reading_unavailable" ? E.imagesOff : E.busy;
    default: return E.unknown;
  }
}

const failed = (status: number, body: unknown, header: (name: string) => string | null) => {
  const e = (body as ApiErrorBody | null)?.error;
  return new AsliError("http", e?.message ?? `Request failed (${status}).`, status, e?.code ?? "",
    e?.request_id ?? header("X-Request-ID"), Number(header("Retry-After") ?? 0) || 0);
};
const unreachable = () => new AsliError(navigator.onLine === false ? "offline" : "network", "Couldn't reach the checking service.");

async function request<T>(path: string, init: RequestInit = {}, signal?: AbortSignal, timeout = TIMEOUT_MS): Promise<T> {
  if (navigator.onLine === false) throw unreachable();
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeout);
  const onAbort = () => ctl.abort();
  if (signal?.aborted) ctl.abort(); else signal?.addEventListener("abort", onAbort);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctl.signal });
    if (!res.ok) throw failed(res.status, await res.json().catch(() => null), (h) => res.headers.get(h));
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof AsliError) throw err;
    if (timedOut) throw new AsliError("timeout", "The check took too long.");
    if (signal?.aborted) throw new AsliError("aborted", "Cancelled.");
    throw unreachable();
  } finally {
    clearTimeout(timer);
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

  /** XHR instead of fetch, because only XHR reports how much of the file has been sent. */
  checkImage(file: File, store: boolean, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<CheckResponse> {
    return new Promise((resolve, reject) => {
      if (navigator.onLine === false) { reject(unreachable()); return; }
      const xhr = new XMLHttpRequest();
      const form = new FormData();
      form.append("file", file);
      form.append("store_with_consent", store ? "true" : "false");
      xhr.open("POST", `${API_BASE}/v1/check/image`);
      xhr.timeout = IMAGE_TIMEOUT_MS;
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      xhr.onload = () => {
        let body: unknown = null;
        try { body = JSON.parse(xhr.responseText); } catch { /* not JSON: handled below */ }
        if (xhr.status >= 200 && xhr.status < 300 && body) resolve(body as CheckResponse);
        else reject(failed(xhr.status, body, (h) => xhr.getResponseHeader(h)));
      };
      xhr.onerror = () => reject(unreachable());
      xhr.ontimeout = () => reject(new AsliError("timeout", "The check took too long."));
      xhr.onabort = () => reject(new AsliError("aborted", "Cancelled."));
      signal?.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(form);
    });
  },

  getCheck: (id: string, token: string, signal?: AbortSignal) =>
    request<StoredCheck>(`/v1/checks/${encodeURIComponent(id)}`, { headers: { "X-Access-Token": token } }, signal),

  deleteCheck: (id: string, token: string) =>
    request<{ deleted: true }>(`/v1/checks/${encodeURIComponent(id)}`, { method: "DELETE", headers: { "X-Access-Token": token } }),
};
