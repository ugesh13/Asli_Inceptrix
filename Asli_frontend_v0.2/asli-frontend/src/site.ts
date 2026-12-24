import type { Lang } from "./i18n";

/** Page names and descriptions. The browser and scripts/prerender.mjs both read them, so they can't drift apart. */
export type Route = "/" | "/saved" | "/privacy" | "*";

export const PAGES: Record<Route, Record<Lang, { title: string; description: string }>> = {
  "/": {
    en: {
      title: "Asli: check the tip before you pay",
      description: "Got an investment tip on WhatsApp or Telegram? Paste it. Asli compares each claim with the SEBI register and NSE's list of shares, and shows you the evidence.",
    },
    hi: {
      title: "Asli: पैसे देने से पहले टिप जांचें",
      description: "WhatsApp या Telegram पर निवेश की टिप आई है? उसे पेस्ट करें। Asli हर दावे को SEBI रजिस्टर और NSE की शेयर सूची से मिलाकर सबूत दिखाता है।",
    },
  },
  "/saved": {
    en: { title: "Saved check | Asli", description: "Open or delete a check you saved, with its check ID and access token." },
    hi: { title: "सहेजी गई जांच | Asli", description: "अपनी सहेजी गई जांच को चेक ID और एक्सेस टोकन से देखें या हटाएं।" },
  },
  "/privacy": {
    en: { title: "Privacy | Asli", description: "What Asli does with the message you paste: it checks it and forgets it. What is kept, where, and for how long." },
    hi: { title: "गोपनीयता | Asli", description: "आपके संदेश का Asli क्या करता है: जांचता है और भूल जाता है। क्या रखा जाता है, कहां और कब तक।" },
  },
  "*": {
    en: { title: "Page not found | Asli", description: "This page doesn't exist." },
    hi: { title: "पेज नहीं मिला | Asli", description: "यह पेज मौजूद नहीं है।" },
  },
};

export const routeOf = (path: string): Route => (path === "/" || path === "/saved" || path === "/privacy" ? path : "*");
