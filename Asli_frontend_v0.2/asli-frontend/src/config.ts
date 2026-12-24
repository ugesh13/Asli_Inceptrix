/** Settings for one deployment. Check each of them before a public launch. */

/**
 * Needed from the team before a public launch: a grievance officer's contact (email or address).
 * While it is empty, the Privacy page has no contact section: we don't invent one.
 */
export const GRIEVANCE_CONTACT = "";

/** The address people see. Used for canonical links and share previews. Override with VITE_SITE_URL. */
export const SITE_URL: string = ((import.meta.env?.VITE_SITE_URL as string | undefined) ?? "https://asli.ugesh-official13.workers.dev").replace(/\/$/, "");

/**
 * Who runs the servers, named on the Privacy page. `logDays` is the longest Cloudflare keeps Workers logs
 * (developers.cloudflare.com/workers/observability/logs/workers-logs). Change both if you host it elsewhere.
 */
export const HOST = { name: "Cloudflare", logDays: 7 };

/** Official pages we send people to. Each one was opened and checked on 24 December 2026. */
export const LINKS = {
  register: "https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes",
  sebiCheck: "https://siportal.sebi.gov.in/intermediary/sebi-check",
  sebi: "https://www.sebi.gov.in/",
  nse: "https://www.nseindia.com/",
  cyber: "https://cybercrime.gov.in/",
  helpline: "tel:1930",
} as const;
