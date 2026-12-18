export function NotFound() {
  return (
    <section className="page wrap" aria-labelledby="nf-title">
      <div className="grid12"><div className="page-panel glass stack">
        <h1 id="nf-title">This page doesn't exist.</h1>
        <p>The link may be wrong or old.</p>
        <p><a href="/" data-link className="btn btn-primary">Go to the checker</a></p>
      </div></div>
    </section>
  );
}
