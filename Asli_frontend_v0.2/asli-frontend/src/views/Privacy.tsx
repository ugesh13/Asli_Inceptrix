import { GRIEVANCE_CONTACT } from "../config";
import { STRINGS, type Lang } from "../i18n";

export function Privacy({ lang = "en" }: { lang?: Lang }) {
  const t = STRINGS[lang];
  return (
    <section className="page wrap" aria-labelledby="privacy-title">
      <div className="grid12"><article className="prose prose-scrim">
        <h1 id="privacy-title">{t.privacyTitle}</h1>
        <p style={{ marginTop: 16 }} className="muted">{t.privacyLead}</p>
        <h2>{t.privacyProcessH}</h2>
        <p>{t.privacyProcessP}</p>
        <h2>{t.privacyKeepH}</h2>
        <ul>
          <li>{t.privacyKeep1}</li>
          <li>{t.privacyKeep2}</li>
          <li>{t.privacyKeep3}</li>
        </ul>
        <h2>{t.privacyDeleteH}</h2>
        <p>{t.privacyDeleteP} (<a href="/saved" data-link>{t.navSaved}</a>)</p>
        <h2>{t.privacyScreenshotsH}</h2>
        <p>{t.privacyScreenshotsP}</p>
        <h2>{t.privacyNotH}</h2>
        <ul>
          <li>{t.privacyNot1}</li>
          <li>{t.privacyNot2}</li>
          <li>{t.privacyNot3}</li>
        </ul>
        {GRIEVANCE_CONTACT && (
          <>
            <h2>{t.privacyContactH}</h2>
            <p>{GRIEVANCE_CONTACT}</p>
          </>
        )}
      </article></div>
    </section>
  );
}
