import { useSyncExternalStore } from "react";
import { useText } from "../env";
import { setMotion, systemReducedMotion } from "../motion/prefs";
import { Ext } from "./Links";
import { Wordmark } from "./Header";

const never = () => () => {};

export function Footer({ motion }: { motion: boolean }) {
  const { S, L } = useText();
  // When the device itself asks for less motion there is nothing to switch: we already follow it.
  const deviceDecides = useSyncExternalStore(never, systemReducedMotion, () => false);
  return (
    <footer className="footer" data-dark>
      <div className="wrap">
        <div className="foot-brand"><Wordmark /><p>{L.footerBlurb}</p></div>
        {L.footerCols.map((c) => (
          <nav key={c.h} className="foot-col" aria-label={c.h}>
            <h2>{c.h}</h2>
            <ul>{c.links.map(([label, href]) => <li key={href}>{href.startsWith("/") ? <a href={href} data-link>{label}</a> : <Ext href={href}>{label}</Ext>}</li>)}</ul>
          </nav>
        ))}
        <div className="foot-base">
          <div><p>{S.footerProto}</p><p className="small muted">{S.footerSources}</p></div>
          {!deviceDecides && <button type="button" className="btn btn-text motion-toggle" aria-pressed={!motion} onClick={() => setMotion(!motion)}>{motion ? S.motionOff : S.motionOn}</button>}
        </div>
      </div>
    </footer>
  );
}
