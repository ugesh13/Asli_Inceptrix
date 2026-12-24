/*
 * Hindi for the sentences the API sends.
 *
 * The rule engine writes English (asli-backend/app/verdict.py, asli-cf-worker/rules.js). Every sentence it can
 * write has one line here. Registration numbers, names and symbols are copied over unchanged. A sentence we
 * don't know stays in English, so nothing is guessed. `npm run check:i18n` runs every sentence in
 * asli-backend/tests/engine/golden.json through this file, so a new English sentence can't be forgotten.
 */
import type { Lang } from "../i18n";

const EXACT: Record<string, string> = {
  // what we found
  "We could not check the SEBI register right now.": "अभी SEBI रजिस्टर नहीं देखा जा सका।",
  "We could not check the SEBI register.": "SEBI रजिस्टर नहीं देखा जा सका।",
  "We could not check the NSE list.": "NSE की सूची नहीं देखी जा सकी।",
  "The number was in our copy of the register, but that copy is out of date.": "यह संख्या रजिस्टर की हमारी प्रति में थी, लेकिन वह प्रति पुरानी हो चुकी है।",
  "An entity with this name is registered, but the message gives no registration number, and anyone can use a real adviser's name. Ask for the number.":
    "इस नाम से कोई पंजीकृत है, लेकिन संदेश में पंजीकरण संख्या नहीं है, और किसी असली सलाहकार का नाम कोई भी इस्तेमाल कर सकता है। संख्या मांगें।",
  "We found no exact match for this name. It may be spelled differently.": "हमें इस नाम से हूबहू मेल नहीं मिला। हो सकता है इसकी वर्तनी अलग हो।",
  "The message names a BSE share. We only hold NSE's list, so we can't check it.": "संदेश में BSE का शेयर बताया गया है। अभी Asli केवल NSE की सूची देखता है।",
  // what it does not prove
  "A registered number only shows that someone with this number is registered. It does not show that this message really comes from them.":
    "पंजीकृत संख्या से केवल इतना पता चलता है कि इस संख्या से कोई पंजीकृत है। इससे यह साबित नहीं होता कि यह संदेश सचमुच उन्हीं का है।",
  "A listed share shows the share exists. It does not make this offer real or safe.":
    "सूचीबद्ध शेयर से केवल यह पता चलता है कि शेयर मौजूद है। इससे यह ऑफ़र असली या सुरक्षित नहीं हो जाता।",
  "Advisers can have more than one number; this is a warning sign, not proof.": "सलाहकार के एक से ज़्यादा नंबर हो सकते हैं; यह चेतावनी का संकेत है, सबूत नहीं।",
  "Advisers can have more than one number, so an extra one is not proof of fraud.": "सलाहकार के एक से ज़्यादा नंबर हो सकते हैं, इसलिए एक अतिरिक्त नंबर धोखाधड़ी का सबूत नहीं है।",
  "Our copy may lag the live register by a few days.": "हमारी प्रति असली रजिस्टर से कुछ दिन पीछे हो सकती है।",
  "Names can be spelled differently; check the register entry yourself.": "नाम की वर्तनी अलग हो सकती है; रजिस्टर का रिकॉर्ड खुद देखें।",
  "Without a registration number we cannot tie a name to one register entry.": "पंजीकरण संख्या के बिना हम किसी नाम को रजिस्टर के एक रिकॉर्ड से नहीं जोड़ सकते।",
  "Small-company (SME) shares are on a separate NSE list that we don't hold, and symbols change after mergers. Check the company name on NSE's website.":
    "छोटी कंपनियों (SME) के शेयर NSE की एक अलग सूची में होते हैं जो हमारे पास नहीं है, और विलय के बाद सिंबल बदल जाते हैं। NSE की वेबसाइट पर कंपनी का नाम देखें।",
  // summary, contradictions, not checked
  "The share is real, but that doesn't make this offer safe.": "शेयर असली है, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।",
  "The shares are real, but that doesn't make this offer safe.": "शेयर असली हैं, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।",
  "The registration is real, but that doesn't make this offer safe.": "पंजीकरण असली है, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।",
  "The registrations are real, but that doesn't make this offer safe.": "पंजीकरण असली हैं, लेकिन इससे यह ऑफ़र सुरक्षित नहीं हो जाता।",
  "We found nothing we could check: no SEBI registration number, adviser name or share symbol.":
    "हमें जांचने लायक कुछ नहीं मिला: न SEBI पंजीकरण संख्या, न सलाहकार का नाम, न शेयर का सिंबल।",
  "The message gives more than one SEBI registration number.": "संदेश में एक से ज़्यादा SEBI पंजीकरण संख्याएं हैं।",
  "Who owns the UPI ID: we can't look that up. Check it on SEBI Check before you pay.": "UPI ID किसकी है: हम यह नहीं देख सकते। पैसे भेजने से पहले इसे SEBI Check पर जांचें।",
  "Website or app links: we don't open them or check where they lead.": "वेबसाइट या ऐप के लिंक: हम इन्हें न खोलते हैं, न यह देखते हैं कि ये कहां ले जाते हैं।",
  "The wording, beyond a few common warning phrases. A scam can be written without any of them.": "संदेश की भाषा, कुछ आम चेतावनी वाले वाक्यांशों को छोड़कर। ठगी वाला संदेश इनके बिना भी लिखा जा सकता है।",
  // warning signs in the wording
  "Nobody can guarantee a return, and SEBI-registered advisers are not allowed to promise one.": "मुनाफ़े की गारंटी कोई नहीं दे सकता, और SEBI-पंजीकृत सलाहकारों को ऐसा वादा करने की अनुमति नहीं है।",
  "Nobody can fix in advance what an investment will earn in a set time.": "तय समय में निवेश पर कितनी कमाई होगी, यह पहले से कोई तय नहीं कर सकता।",
  "Scam tips are often passed around in paid or VIP groups. Paying for a tip doesn't make it true.": "ठगी वाली टिप अक्सर पेड या VIP ग्रुप में फैलाई जाती हैं। पैसे देने से टिप सच नहीं हो जाती।",
  "Asking for money before you can join is a common way to take it and disappear.": "जुड़ने से पहले पैसे मांगना, पैसे लेकर गायब हो जाने का एक आम तरीका है।",
  "Pressure to act now is there to stop you from checking.": "तुरंत करने का दबाव आपको जांचने से रोकने के लिए होता है।",
  "A registered adviser can give you their SEBI number before you pay or join. Ask for it first.": "पंजीकृत सलाहकार पैसे लेने या जोड़ने से पहले अपना SEBI नंबर दे सकता है। पहले नंबर मांगें।",
  "Never share an OTP or your screen: it can let someone take money from your account.": "OTP या अपनी स्क्रीन कभी साझा न करें: इससे कोई आपके खाते से पैसे निकाल सकता है।",
  "Asli compares claims with copies of official lists. 'Records match' is not a safety guarantee: scammers copy real registration numbers. A warning is a sign to stop and check, not proof of fraud. This is not legal or investment advice. If you have lost money, call 1930 or report at cybercrime.gov.in.":
    "Asli दावों को आधिकारिक सूचियों की प्रतियों से मिलाता है। 'रिकॉर्ड मेल खाते हैं' सुरक्षा की गारंटी नहीं है: ठग असली पंजीकरण संख्याओं की नकल करते हैं। चेतावनी का मतलब है रुकना और जांचना, यह धोखाधड़ी का सबूत नहीं है। यह कानूनी या निवेश सलाह नहीं है। अगर आपके पैसे जा चुके हैं, तो 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत करें।",
  // names of lists
  "SEBI intermediary register": "SEBI मध्यस्थ रजिस्टर",
  "SEBI intermediary register (contact details)": "SEBI मध्यस्थ रजिस्टर (संपर्क विवरण)",
  "NSE list of listed equities": "NSE की सूचीबद्ध शेयर सूची",
};

const WORD: Record<string, string> = {
  phone: "फ़ोन नंबर", "phone number": "फ़ोन नंबर", email: "ईमेल", "email address": "ईमेल", website: "वेबसाइट",
  "SEBI register": "SEBI रजिस्टर", "NSE share list": "NSE की शेयर सूची",
};
const STATUS: Record<string, string> = {
  cancelled: "रद्द", canceled: "रद्द", revoked: "रद्द", suspended: "निलंबित", surrendered: "लौटाया गया",
  expired: "समाप्त", lapsed: "समाप्त", inactive: "बंद", "not active": "बंद", barred: "प्रतिबंधित",
};
const MONTH: Record<string, string> = {
  Jan: "जनवरी", Feb: "फ़रवरी", Mar: "मार्च", Apr: "अप्रैल", May: "मई", Jun: "जून", Jul: "जुलाई", Aug: "अगस्त",
  Sep: "सितंबर", Oct: "अक्टूबर", Nov: "नवंबर", Dec: "दिसंबर",
};
const day = (s: string) => s.replace(/[A-Z][a-z]{2}/, (m) => MONTH[m] ?? m);
/** "phone, email and website" as [words in Hindi, how many] */
const words = (s: string): [string, number] => {
  const all = s.split(/, | and /).map((w) => WORD[w] ?? w);
  return [all.length > 1 ? `${all.slice(0, -1).join(", ")} और ${all[all.length - 1]}` : all[0], all.length];
};
const are = (n: number) => (n === 1 ? "है" : "हैं");
const REG = "(IN[A-Z]\\d{9})";

const RULES: [RegExp, (...m: string[]) => string][] = [
  // registration number
  [new RegExp(`^${REG} is not in our copy of the SEBI register\\.$`), (r) => `${r} SEBI रजिस्टर की हमारी प्रति में नहीं है।`],
  [new RegExp(`^${REG} is not in the data we hold, but that data is a sample or out of date, so we cannot say it is unregistered\\.$`),
    (r) => `${r} हमारे पास मौजूद डेटा में नहीं है, लेकिन वह डेटा नमूना है या पुराना है, इसलिए हम इसे अपंजीकृत नहीं कह सकते।`],
  [new RegExp(`^${REG} is listed as '(.*)' in the register\\.$`), (r, s) => `रजिस्टर में ${r} की स्थिति '${STATUS[s] ?? s}' दर्ज है।`],
  [new RegExp(`^${REG} is in the register, but that registration ended on (.+)\\.$`), (r, d) => `${r} रजिस्टर में है, लेकिन यह पंजीकरण ${day(d)} को खत्म हो गया था।`],
  [new RegExp(`^${REG} belongs to '(.*)', not to the name in the message \\('(.*)'\\)\\.$`), (r, a, b) => `${r} '${a}' की संख्या है, संदेश में दिए नाम ('${b}') की नहीं।`],
  [new RegExp(`^The register lists ${REG} as '(.*)'\\. We can't tell from that whether it is active\\.$`),
    (r, s) => `रजिस्टर में ${r} की स्थिति '${STATUS[s] ?? s}' लिखी है। इससे पता नहीं चलता कि पंजीकरण चालू है या नहीं।`],
  [new RegExp(`^${REG} matched a row in the simulated SEBI sample list, not the official register\\.$`),
    (r) => `${r} हमारी बनावटी SEBI नमूना सूची की एक पंक्ति से मेल खाता है, आधिकारिक रजिस्टर से नहीं।`],
  [new RegExp(`^${REG} is registered and the name matches\\.$`), (r) => `${r} पंजीकृत है और नाम मेल खाता है।`],
  [new RegExp(`^${REG} is registered \\('(.*)'\\)\\. The message gave no name to compare\\.$`), (r, n) => `${r} पंजीकृत है ('${n}')। संदेश में मिलाने के लिए कोई नाम नहीं था।`],
  // contact details
  [new RegExp(`^The (.+) in the message differs? from the register entry for ${REG}\\. Contact the adviser only through the details in the register\\.$`), (k, r) => {
    const [w, n] = words(k);
    return `संदेश और ${r} के रजिस्टर रिकॉर्ड में ${w} अलग ${are(n)}। सलाहकार से केवल रजिस्टर में दिए गए संपर्क से ही बात करें।`;
  }],
  [new RegExp(`^The message gives more than one (.+)\\. One is in the register entry for ${REG}, another is not\\. Use only the details in the register\\.$`),
    (k, r) => `संदेश में एक से ज़्यादा ${words(k)[0]} हैं। इनमें से एक ${r} के रजिस्टर रिकॉर्ड में है और एक नहीं है। केवल रजिस्टर में दिए गए संपर्क का उपयोग करें।`],
  [new RegExp(`^The contact details matched a row in the simulated SEBI sample list for ${REG}, not the official register\\.$`),
    (r) => `संपर्क विवरण ${r} के लिए हमारी बनावटी SEBI नमूना सूची की एक पंक्ति से मेल खाते हैं, आधिकारिक रजिस्टर से नहीं।`],
  [new RegExp(`^The contact details agree with our copy of the register entry for ${REG}, but that copy is out of date\\.$`),
    (r) => `संपर्क विवरण ${r} के रजिस्टर रिकॉर्ड की हमारी प्रति से मेल खाते हैं, लेकिन वह प्रति पुरानी हो चुकी है।`],
  [new RegExp(`^The contact details we could compare agree with the register entry for ${REG}\\.$`), (r) => `जिन संपर्क विवरणों को हम मिला सके, वे ${r} के रजिस्टर रिकॉर्ड से मेल खाते हैं।`],
  // shares
  [/^(\S+) looks like an exchange-traded fund\. Funds are on a separate NSE list that we don't hold\.$/, (s) => `${s} एक्सचेंज-ट्रेडेड फंड (ETF) लगता है। फंड NSE की एक अलग सूची में होते हैं, जो हमारे पास नहीं है।`],
  [/^The message says (\S+) trades on NSE, but it is not on NSE's main list of shares\.$/, (s) => `संदेश कहता है कि ${s} NSE पर चलता है, लेकिन यह NSE की मुख्य शेयर सूची में नहीं है।`],
  [/^We did not find (\S+) in the NSE data we hold\.$/, (s) => `हमारे पास मौजूद NSE डेटा में ${s} नहीं मिला।`],
  [/^(\S+) matched a row in the simulated NSE sample list, not the official list\.$/, (s) => `${s} हमारी बनावटी NSE नमूना सूची की एक पंक्ति से मेल खाता है, आधिकारिक सूची से नहीं।`],
  [/^(\S+) is in our copy of the NSE list, but that copy is out of date\.$/, (s) => `${s} NSE सूची की हमारी प्रति में है, लेकिन वह प्रति पुरानी हो चुकी है।`],
  [/^(\S+) \((.*)\) is listed on NSE\.$/, (s, c) => `${s} (${c}) NSE पर सूचीबद्ध है।`],
  // contradictions
  [new RegExp(`^${REG} is in the SEBI register under a different name from the one in this message\\.$`), (r) => `${r} SEBI रजिस्टर में है, लेकिन इस संदेश में दिए नाम से अलग नाम पर।`],
  [new RegExp(`^${REG} is in the register, but the (.+) in this message (?:is not the one|are not the ones) listed there\\.$`), (r, k) => {
    const [w, n] = words(k);
    return `${r} रजिस्टर में है, लेकिन वहां दर्ज ${w} इस संदेश से अलग ${are(n)}।`;
  }],
  // UPI IDs
  [/^'@(.+)' is the form SEBI has asked registered firms to use\. Still check the payee's name in SEBI Check and in your UPI app before you pay\.$/,
    (p) => `'@${p}' वही रूप है जिसे SEBI ने पंजीकृत फर्मों से इस्तेमाल करने को कहा है। फिर भी पैसे भेजने से पहले SEBI Check और अपने UPI ऐप में पाने वाले का नाम जांचें।`],
  [/^Money would go to '(.+)' on '@(.+)', which may not be the adviser named\. SEBI has asked registered firms to collect money through UPI IDs with '@valid' before the bank's name\.$/,
    (h, p) => `पैसे '@${p}' पर '${h}' को जाएंगे, जो शायद संदेश में बताए गए सलाहकार न हों। SEBI ने पंजीकृत फर्मों से कहा है कि वे ऐसी UPI ID से पैसे लें जिसमें बैंक के नाम से पहले '@valid' हो।`],
  // not checked, and the state of our lists
  [/^The (.+): we had nothing in the register to compare (?:it|them) with\.$/, (k) => `${words(k)[0]}: मिलाने के लिए रजिस्टर में हमारे पास कुछ नहीं था।`],
  [/^SAMPLE DATA: the (.+) on this server (?:is a small, made-up sample|are small, made-up samples), not the real records\. Results are for testing the prototype only\.$/, (k) => {
    const [w, n] = words(k);
    return `नमूना डेटा: इस सर्वर पर ${w} ${n === 1 ? "एक छोटा, बनावटी नमूना है" : "छोटे, बनावटी नमूने हैं"}, असली रिकॉर्ड नहीं। परिणाम केवल प्रोटोटाइप जांचने के लिए हैं।`;
  }],
  [/^OUT OF DATE: our copy of the (.+) is from (.+)\. Until it is updated we can't confirm anything from it\.$/,
    (k, d) => `पुराना डेटा: ${words(k)[0]} की हमारी प्रति ${day(d)} की है। अपडेट होने तक हम इससे कुछ भी पक्का नहीं कर सकते।`],
];

/** "1 warning sign, 2 records match, 1 claim we can't confirm." */
function counts(s: string): string | null {
  const parts = s.replace(/\.$/, "").split(", ").map((p) => {
    const m = /^(\d+) (warning signs? in the records|warning signs?|record matches|records match|claims? we can't confirm)$/.exec(p);
    if (!m) return null;
    const one = m[1] === "1";
    if (m[2].endsWith("in the records")) return `रिकॉर्ड में ${m[1]} चेतावनी संकेत`;
    if (m[2].startsWith("warning")) return `${m[1]} चेतावनी संकेत`;
    if (m[2].startsWith("record")) return one ? "1 रिकॉर्ड मेल खाता है" : `${m[1]} रिकॉर्ड मेल खाते हैं`;
    return one ? "1 दावे की पुष्टि नहीं हो सकी" : `${m[1]} दावों की पुष्टि नहीं हो सकी`;
  });
  return parts.includes(null) ? null : `${parts.join(", ")}।`;
}

/** Hindi for one of the engine's sentences, or null when we have none. */
export function toHindi(text: string): string | null {
  if (Object.hasOwn(EXACT, text)) return EXACT[text];
  // The note about our lists can hold up to three notes in one string.
  // A summary can say that the share is real and then count the rest.
  const notes = text.split(/ (?=OUT OF DATE: )|(?<=make this offer safe\.) /);
  if (notes.length > 1) {
    const all = notes.map(toHindi);
    return all.includes(null) ? null : all.join(" ");
  }
  for (const [re, make] of RULES) {
    const m = re.exec(text);
    if (m) return make(...m.slice(1));
  }
  return counts(text);
}

/** The sentence in the reader's language. English when we have no Hindi for it. */
export const inLang = (text: string, lang: Lang): string => (lang === "hi" ? toHindi(text) ?? text : text);
