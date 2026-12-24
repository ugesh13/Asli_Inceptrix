import { inLang } from "../api/hindi";
import type { SourcesResponse } from "../api/types";
import { useText } from "../env";
import { Poster } from "../scene/Poster";
import { SourceChips } from "../ui/SourceChips";
import { Checker } from "./Checker";
import { HowItWorks } from "./HowItWorks";
import { Faq, FinalCta, Ledger, Signs } from "./Landing";
import { Result } from "./Result";
import type { Check } from "./useCheck";

export function Home({ c, sources, failed, online, scrub }: { c: Check; sources: SourcesResponse | null; failed: boolean; online: boolean; scrub: boolean }) {
  const { lang, S, L } = useText();
  return (
    <>
      <section className="hero wrap" aria-labelledby="hero-title">
        <div className="hero-text">
          <h1 id="hero-title">{L.heroA}<br />{L.heroB}</h1>
          <p className="lead">{S.heroLead}</p>
          <div className="btn-row">
            <a href="/#checker" data-link className="btn btn-primary btn-xl">{L.ctaCheck}</a>
            <a href="/#how" data-link className="btn btn-xl">{L.ctaHow}</a>
          </div>
          <SourceChips sources={sources} failed={failed} />
        </div>
        <div className="hero-visual" data-stage="hero"><Poster /></div>
      </section>
      <Checker c={c} online={online} imagesOff={sources?.image_reading === false} />
      {/* Always on the page: screen readers only announce a change in a region they already know. */}
      <p className="sr-only" role="status">{c.running ? (c.slow ? S.slowLine : S.submitBusy) : c.done ? `${c.done.res.wording?.length ? `${S.wordingHead}. ` : ""}${inLang(c.done.res.summary, lang)}` : ""}</p>
      <Result c={c} />
      <HowItWorks c={c} scrub={scrub} />
      <Ledger />
      <Signs c={c} />
      <Faq />
      <FinalCta />
    </>
  );
}
