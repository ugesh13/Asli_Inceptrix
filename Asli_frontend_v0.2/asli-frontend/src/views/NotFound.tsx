import { useText } from "../env";
import { Rosette } from "../scene/Poster";

/** A blank note: the paper is there, but nothing is printed on it. */
export function NotFound() {
  const { S, L } = useText();
  return (
    <section className="page wrap not-found" aria-labelledby="nf-title">
      <div className="nf-visual poster" aria-hidden="true"><Rosette /><div className="poster-note"><i className="poster-seal">?</i></div></div>
      <div className="page-head">
        <h1 id="nf-title">{S.nfTitle}</h1>
        <p className="section-lead">{S.nfBody}</p>
        <div className="btn-row"><a href="/#checker" data-link className="btn btn-primary btn-xl">{L.ctaCheck}</a><a href="/saved" data-link className="btn btn-xl">{S.nfSaved}</a></div>
      </div>
    </section>
  );
}
