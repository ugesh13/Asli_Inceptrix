/**
 * All words on the new landing sections live here so the team can replace them in one place.
 * Everything below is true to what Asli does today (no invented numbers or customers).
 * Hindi falls back to English for these sections until the team supplies translations.
 */
export const LANDING = {
  heroKicker: "Built for the moment before you pay",
  heroTitleA: "Check the tip",
  heroTitleB: "before you pay.",
  heroLead: "Paste a message or upload a screenshot. Asli checks each claim against copies of the SEBI register and NSE's list of shares, then shows you the evidence, line by line.",
  ctaPrimary: "Start a check",
  ctaSecondary: "See how it works",
  floatCards: [
    { tone: "match", title: "SEBI registration no.", word: "Records match", meta: "INH990000201" },
    { tone: "warning", title: "Phone number", word: "Warning sign", meta: "Not the one on record" },
    { tone: "unknown", title: "Share named in tip", word: "Can't confirm", meta: "Not on the NSE list" },
  ] as const,
  marquee: ["SEBI register", "NSE equities", "Registration numbers", "Phone numbers", "UPI IDs", "Email addresses", "Links", "Share names", "Adviser names"],

  checkerTitle: "Paste it. Get the evidence.",
  checkerLead: "Works with a forwarded WhatsApp or Telegram message, or a screenshot of one. No account needed.",
  checkerPoints: [
    { h: "Registration numbers", p: "Matched to the SEBI register, with the record shown." },
    { h: "Shares", p: "Looked up in NSE's list of listed companies." },
    { h: "Contact details", p: "Phones, emails, UPI IDs and links compared with each other and the record." },
  ],

  featuresTitle: "Every claim gets its own record.",
  featuresLead: "No score, no guesswork. For each claim in the tip, you see what we found, where, and how old our copy is.",
  features: [
    { id: "sebi", size: "wide", h: "SEBI registration check", p: "We match the registration number and the name against our copy of SEBI's register, and show the fields from the record itself.", viz: "sebi" },
    { id: "nse", size: "tall", h: "NSE share lookup", p: "Is the share real and listed? We check the symbol against NSE's list.", viz: "nse" },
    { id: "cross", size: "std", h: "Spots contradictions", p: "If the phone in the message isn't the one on the adviser's record, we flag the mismatch.", viz: "cross" },
    { id: "shot", size: "std", h: "Reads screenshots", p: "A model only copies the text out of the image. Fixed rules decide the result.", viz: "shot" },
    { id: "priv", size: "std", h: "Private by default", p: "Nothing is saved unless you tick the box. Then it is deleted after 30 days.", viz: "priv" },
    { id: "lang", size: "wide", h: "English and हिंदी", p: "Switch language any time from the menu. The checker, results and privacy notes are all translated.", viz: "lang" },
  ] as const,

  flagsTitle: "Signs a tip is worth a second look.",
  flagsLead: "A warning is a reason to stop and verify, not proof of fraud.",
  flags: [
    { h: "Guaranteed returns", p: "No adviser can promise a profit. Be wary of fixed or \"sure-shot\" numbers." },
    { h: "Unregistered adviser", p: "Investment advisers in India must hold a SEBI registration. Ask for the number." },
    { h: "Pay a personal UPI ID", p: "Fees to a person's own UPI ID, not a business account, are a red flag." },
    { h: "Pressure to act today", p: "\"Last slots\" and countdowns are meant to stop you from checking first." },
  ],

  stats: [
    { n: 2, suffix: "", label: "official lists checked", sub: "SEBI register and NSE equities" },
    { n: 4, suffix: "", label: "kinds of claim understood", sub: "registration, name, share, contact" },
    { n: 30, suffix: " days", label: "longest we keep a check", sub: "only if you tick the box" },
    { n: 0, suffix: "", label: "accounts to create", sub: "no sign-up, no cookies" },
  ],

  faqTitle: "Questions, answered plainly.",
  faq: [
    { q: "Does \"Records match\" mean the tip is safe?", a: "No. It means the details match an official record. Scammers copy real advisers' names and numbers, so always contact the adviser using the phone or email in SEBI's record, not the one in the message." },
    { q: "What do you do with my message?", a: "Our server reads it, checks it, sends the result back and forgets it. We only keep a result if you choose the option to save it, and then only for 30 days." },
    { q: "Where does the data come from?", a: "Copies of SEBI's register of advisers and NSE's list of shares, loaded by our team. The date of each copy is shown at the top of the page and on every result." },
    { q: "Is this investment advice?", a: "No. Asli is an early prototype that compares claims with public lists. It is not legal or investment advice and it never tells you to buy or sell." },
    { q: "Why do you say \"Can't confirm\" sometimes?", a: "When a list doesn't contain what we need, or our copy is a sample, we say so rather than guess." },
  ],

  ctaTitle: "Five seconds now can save you a lot later.",
  ctaLead: "Got a tip in a group chat? Check it before any money moves.",
  ctaButton: "Check a tip now",

  footerCols: [
    { h: "Product", links: [["How it works", "/#how"], ["Check a tip", "/#checker"], ["Saved check", "/saved"]] },
    { h: "Trust", links: [["Privacy", "/privacy"], ["SEBI register", "https://www.sebi.gov.in/"], ["NSE India", "https://www.nseindia.com/"]] },
  ] as const,
  footerBlurb: "Asli compares investment tips with official lists and shows the evidence. An early prototype built for Inceptrix 3.0.",
};
