import { useEffect, useState } from "react";
import type { DatasetView, SourcesResponse } from "../api/types";
import { api } from "../api/client";
import { useText } from "../env";
import { fmtDate } from "../views/labels";
import { Icon } from "./Icon";

const RETRY_MS = 15_000;

/** Which lists the server holds. Asks again by itself after a failure. */
export function useSources(online: boolean) {
  const [sources, setSources] = useState<SourcesResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!online) return;
    const ctl = new AbortController();
    let timer = 0;
    const load = () => api.sources(ctl.signal).then((s) => { setSources(s); setFailed(false); })
      .catch(() => { if (ctl.signal.aborted) return; setFailed(true); timer = window.setTimeout(load, RETRY_MS); });
    void load();
    return () => { ctl.abort(); clearTimeout(timer); };
  }, [online]);
  return { sources, failed };
}

/** Which list, how old, and whether it is made-up sample data. Always visible near the top. */
export function SourceChips({ sources, failed }: { sources: SourcesResponse | null; failed: boolean }) {
  const { lang, S } = useText();
  const chip = (label: string, ds: DatasetView | undefined) => {
    const kind = !ds ? "loading" : !ds.loaded ? "missing" : ds.kind ?? (ds.is_sample_data ? "sample" : ds.stale ? "stale" : "official");
    const status = kind === "loading" ? (failed ? S.sourceUnknown : S.sourceLoading) : kind === "missing" ? S.sourceUnknown
      : kind === "sample" ? S.sourceSample : `${kind === "stale" ? S.sourceStale : S.sourceOfficial}, ${fmtDate(ds!.as_of, lang)}`;
    return <span className={`source-chip ${kind}`}><Icon name={kind === "official" ? "match" : "info"} />{label}: {status}</span>;
  };
  return <ul className="sources-line" aria-label={S.sourcesAria}><li>{chip(S.sourceSebiLabel, sources?.sebi)}</li><li>{chip(S.sourceNseLabel, sources?.nse)}</li></ul>;
}
