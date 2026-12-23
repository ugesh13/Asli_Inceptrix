import type { ClaimType, Outcome, Verdict } from "../api/types";

export const OUTCOME_WORD: Record<Outcome, string> = { match: "Records match", warning: "Warning sign", cant_confirm: "Can't confirm" };
export const OUTCOME_CLASS: Record<Outcome, "match" | "warning" | "unknown"> = { match: "match", warning: "warning", cant_confirm: "unknown" };
export const OUTCOME_ICON = OUTCOME_CLASS;
export const VERDICT_CLASS: Record<Verdict, "match" | "warning" | "unknown"> = { records_match: "match", warning_sign: "warning", cant_confirm: "unknown" };

export const CLAIM_TYPE: Record<ClaimType, string> = {
  sebi_registration: "SEBI registration number",
  adviser_name: "Adviser or analyst name",
  listed_share: "Share named in the message",
  contact_details: "Phone, email, UPI ID or link",
};

export const NEXT_STEP: Record<Verdict, string> = {
  warning_sign: "Don't pay or share any details yet. Look the registration number up yourself on SEBI's website, and only contact the adviser through the details in that record.",
  records_match: "Before you pay, contact the adviser using the phone or email in SEBI's record, not the one in the message. Scammers often copy real advisers' names and numbers.",
  cant_confirm: "Ask the sender for their SEBI registration number, then check it here or on SEBI's website before you pay anything.",
};

export const EXAMPLES = [
  {
    id: "warning",
    label: "Run example: A tip with a warning sign",
    labelHi: "उदाहरण चलाएं: चेतावनी संकेत वाली टिप",
    expected: "Shows: a warning, phone does not match the register",
    expectedHi: "दिखाता है: चेतावनी, फ़ोन रजिस्टर से मेल नहीं खाता",
    text: "Research Analyst: Kiran Mehta Research INH990000201. Buy NSE: SMPLPOWER. Call 9876543210",
  },
  {
    id: "match",
    label: "Run example: A tip with a real NSE share",
    labelHi: "उदाहरण चलाएं: असली NSE शेयर वाली टिप",
    expected: "Shows: NSE official match; SEBI sample can't confirm",
    expectedHi: "दिखाता है: NSE मेल खाता है; SEBI नमूना डेटा पुष्टि नहीं कर सकता",
    text: "Adviser: Asha Rao Advisory INA990000101 buy #INFY",
  },
  {
    id: "unknown",
    label: "Run example: A tip we can't confirm",
    labelHi: "उदाहरण चलाएं: जिसकी पुष्टि नहीं हो सकती",
    expected: "Shows: can't confirm, nothing checkable",
    expectedHi: "दिखाता है: पुष्टि नहीं हो सकी, जांचने योग्य कुछ नहीं",
    text: "Guaranteed 40% monthly returns, join now",
  },
];

export type Lang = "en" | "hi";

export const HI = {
  verdict: {
    records_match: "रिकॉर्ड मेल खाते हैं",
    warning_sign: "चेतावनी का संकेत",
    cant_confirm: "पुष्टि नहीं हो सकी",
  } as Record<Verdict, string>,
  outcome: {
    match: "रिकॉर्ड मेल खाते हैं",
    warning: "चेतावनी का संकेत",
    cant_confirm: "पुष्टि नहीं हो सकी",
  } as Record<Outcome, string>,
  claimType: {
    sebi_registration: "SEBI पंजीकरण संख्या",
    adviser_name: "सलाहकार या विश्लेषक का नाम",
    listed_share: "संदेश में बताया गया शेयर",
    contact_details: "फ़ोन, ईमेल, UPI या लिंक",
  } as Record<ClaimType, string>,
  safetyLine: "रिकॉर्ड मेल खाना सुरक्षा की गारंटी नहीं है।",
  nextStepTitle: "आगे क्या करें",
  nextStep: {
    warning_sign: "अभी पैसे न भेजें और न ही कोई जानकारी साझा करें। SEBI की वेबसाइट पर खुद पंजीकरण संख्या जांचें और केवल रिकॉर्ड में दिए गए संपर्क से बात करें।",
    records_match: "भुगतान करने से पहले SEBI रिकॉर्ड में दिए गए फ़ोन या ईमेल से सलाहकार की पुष्टि करें। ठग अक्सर असली सलाहकारों के नाम और नंबर की नकल करते हैं।",
    cant_confirm: "भेजने वाले से उनकी SEBI पंजीकरण संख्या मांगें और भुगतान से पहले यहाँ या SEBI की वेबसाइट पर जांचें।",
  } as Record<Verdict, string>,
  doesNotProve: "यह क्या साबित नहीं करता:",
  contradictionTitle: "एक ही संदेश में विरोधाभास",
  upiTitle: "UPI भुगतान संकेत (प्रमाण नहीं)",
  notCheckedTitle: "हमने क्या नहीं जांचा",
  checkAnother: "एक और संदेश जांचें",
};

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "unknown date";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
