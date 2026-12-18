export function Privacy() {
  return (
    <section className="page wrap" aria-labelledby="privacy-title">
      <div className="grid12"><article className="prose">
        <h1 id="privacy-title">How Asli handles your data</h1>
        <p style={{ marginTop: 16 }} className="muted">Plain-language summary for the prototype. This is not legal advice, and the team will review it before any public launch.</p>
        <h2>What we process</h2>
        <p>The message text or screenshot you send, only to check its claims. Our server reads it, checks it, sends the result back and then forgets it.</p>
        <h2>What we keep</h2>
        <ul>
          <li>Nothing, unless you tick "Save this check for 30 days".</li>
          <li>If you tick it, we keep only the result and the claims we found, not your whole message or screenshot, for 30 days. Then it's deleted automatically.</li>
          <li>Anyone with the check ID and access token can see it, so keep them private. We store the token only in a scrambled (hashed) form.</li>
        </ul>
        <h2>Deleting a saved check</h2>
        <p>Use the "Delete" button after a check, or the <a href="/saved" data-link>Saved check</a> page. Deleting is immediate and can't be undone.</p>
        <h2>Screenshots</h2>
        <p>If screenshot reading is switched on, the image is sent to an AI model (Anthropic's Claude) only to copy the text out of it. The model never decides the result; fixed rules do.</p>
        <h2>What this site doesn't do</h2>
        <ul>
          <li>No accounts, no cookies, no analytics, no ads, no third-party scripts. Fonts are served from this site.</li>
          <li>One setting is stored in your browser: whether you turned motion off. It's not personal data.</li>
          <li>Server logs keep a scrambled version of your IP address for abuse limits, never your message.</li>
        </ul>
        <h2>Contact</h2>
        <p>The team will add a grievance contact here before any public launch.</p>
      </article></div>
    </section>
  );
}
