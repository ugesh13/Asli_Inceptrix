import type { Lang } from "../i18n";
import type { IconName } from "../ui/Icon";
import { LINKS } from "../config.ts";

/**
 * Words for the landing sections, English and Hindi. Everything here is true of what Asli does today:
 * no invented numbers, customers or claims (PRODUCT.md). Hindi needs a native speaker's review.
 */
interface Copy {
  heroA: string; heroB: string; ctaCheck: string; ctaHow: string;
  checkerTitle: string; checkerLead: string; examplesTitle: string;
  ledgerTitle: string; ledgerLead: string; ledgerHead: [string, string, string];
  ledger: { icon: IconName; claim: string; list: string; get: string }[];
  signsTitle: string; signsLead: string; signsHint: string; signsFrom: string; signsCheck: string;
  /** The sample message. `sign` marks a phrase that can be opened; its full stop goes with it, so it never wraps alone. */
  tip: { text: string; sign?: number }[]; signs: { h: string; p: string }[];
  faqTitle: string; faq: { q: string; a: string }[];
  ctaTitle: string; ctaLead: string;
  footerBlurb: string; footerCols: { h: string; links: [string, string][] }[];
}

export const LANDING: Record<Lang, Copy> = {
  en: {
    heroA: "Check the tip", heroB: "before you pay",
    ctaCheck: "Check a tip",
    ctaHow: "See how it works",
    checkerTitle: "Paste the message. See what holds up.",
    checkerLead: "Any tip you were sent on WhatsApp, Telegram or SMS. No account needed.",
    examplesTitle: "No tip handy? Try one of these",
    ledgerTitle: "Every claim is checked against a list",
    ledgerLead: "You never get a score. You get each claim, what we compared it with, and what we found.",
    ledgerHead: ["In the message", "Compared with", "What you see"],
    ledger: [
      { icon: "id", claim: "SEBI registration number", list: "Our copy of SEBI's register", get: "The name, status and expiry date on that number" },
      { icon: "person", claim: "Adviser or analyst name", list: "The name on that registration", get: "Whether the number belongs to someone else" },
      { icon: "phone", claim: "Phone, email or website", list: "The contact details on that record", get: "A warning if the message uses different ones" },
      { icon: "chart", claim: "Share symbol", list: "NSE's list of shares", get: "The company behind it, or that it isn't listed" },
    ],
    signsTitle: "Read it like someone who has seen it before",
    signsLead: "This is a made-up tip with four common warning signs in it.",
    signsHint: "Choose a highlighted phrase to see why it matters.",
    signsFrom: "Stock Winners VIP, sample message",
    signsCheck: "Check this message",
    tip: [
      { text: "Dear member, our expert has a " }, { text: "guaranteed 40% return", sign: 0 }, { text: " this month. " },
      { text: "SEBI number shared after joining.", sign: 1 }, { text: " Pay ₹4,999 to " }, { text: "rahul.k77@okbank.", sign: 2 }, { text: " " },
      { text: "Only 3 seats left, closing at 6 pm.", sign: 3 },
    ],
    signs: [
      { h: "Nobody can guarantee a return", p: "SEBI-registered advisers are not allowed to promise profits. A fixed number is a reason to stop." },
      { h: "The number should come first", p: "Investment advisers in India must hold a SEBI registration. Ask for the number before you pay, then check it." },
      { h: "A personal UPI ID", p: "This money goes to a person, not a firm. SEBI has asked registered firms to use UPI IDs with \"@valid\" before the bank's name. You can look any UPI ID up on SEBI Check." },
      { h: "Pressure to act now", p: "Countdowns and last seats are there to stop you from checking. Take the time anyway." },
    ],
    faqTitle: "Before you rely on it",
    faq: [
      { q: "Does \"Records match\" mean the tip is safe?", a: "No. It means the details match a record. Scammers copy real advisers' names and numbers, so always contact the adviser using the phone or email in SEBI's record, not the one in the message." },
      { q: "What do you do with my message?", a: "Our server reads it, checks it, sends the result back and forgets it. We never store it. If you choose to save a result, we keep the verdict and the claims for 30 days, not the message." },
      { q: "Where does the data come from?", a: "The share list is a copy of NSE's own file. The SEBI register is a small made-up sample for now, because SEBI doesn't publish the register as a single file. Both are labelled at the top of the page and on every result." },
      { q: "Why does it say \"Can't confirm\"?", a: "When a list doesn't contain what we need, or our copy is old or only a sample, we say so instead of guessing." },
      { q: "Is this investment advice?", a: "No. Asli is an early prototype that compares claims with lists. It never tells you to buy or sell." },
    ],
    ctaTitle: "Got a tip? Hold it up to the light",
    ctaLead: "It takes a few seconds, before any money moves.",
    footerBlurb: "Asli compares investment tips with lists and shows the evidence. An early prototype built for Inceptrix 3.0.",
    footerCols: [
      { h: "Asli", links: [["How it works", "/#how"], ["Check a tip", "/#checker"], ["Saved check", "/saved"], ["Privacy", "/privacy"]] },
      { h: "Check it yourself", links: [["SEBI's register of advisers", LINKS.register], ["SEBI Check, for UPI IDs", LINKS.sebiCheck], ["NSE India", LINKS.nse]] },
      { h: "If you've lost money", links: [["Call 1930", LINKS.helpline], ["Report cyber fraud", LINKS.cyber]] },
    ],
  },
  hi: {
    heroA: "पैसे देने से पहले", heroB: "टिप जांचें",
    ctaCheck: "टिप जांचें",
    ctaHow: "देखें यह कैसे काम करता है",
    checkerTitle: "संदेश पेस्ट करें। देखें क्या सही निकलता है।",
    checkerLead: "WhatsApp, Telegram या SMS पर आई कोई भी टिप चलेगी। खाता बनाने की ज़रूरत नहीं।",
    examplesTitle: "टिप नहीं है? इनमें से एक आज़माएं",
    ledgerTitle: "हर दावा एक सूची से मिलाया जाता है",
    ledgerLead: "कोई स्कोर नहीं। हर दावे के साथ दिखता है कि हमने उसे किससे मिलाया और क्या मिला।",
    ledgerHead: ["संदेश में", "किससे मिलाया", "आपको क्या दिखेगा"],
    ledger: [
      { icon: "id", claim: "SEBI पंजीकरण संख्या", list: "SEBI रजिस्टर की हमारी प्रति", get: "उस नंबर पर दर्ज नाम, स्थिति और अंतिम तारीख" },
      { icon: "person", claim: "सलाहकार या विश्लेषक का नाम", list: "उस पंजीकरण पर दर्ज नाम", get: "क्या नंबर किसी और का है" },
      { icon: "phone", claim: "फ़ोन, ईमेल या वेबसाइट", list: "उस रिकॉर्ड के संपर्क विवरण", get: "संदेश में अलग संपर्क हो तो चेतावनी" },
      { icon: "chart", claim: "शेयर का सिंबल", list: "NSE की शेयर सूची", get: "उसके पीछे की कंपनी, या यह कि वह सूचीबद्ध नहीं है" },
    ],
    signsTitle: "इसे ऐसे पढ़ें जैसे पहले देख चुके हों",
    signsLead: "यह एक बनावटी टिप है जिसमें चार आम चेतावनी संकेत हैं।",
    signsHint: "रंगे हुए किसी हिस्से को चुनें और जानें कि वह क्यों मायने रखता है।",
    signsFrom: "Stock Winners VIP, नमूना संदेश",
    signsCheck: "इस संदेश को जांचें",
    tip: [
      { text: "प्रिय सदस्य, हमारे विशेषज्ञ के पास इस महीने " }, { text: "40% पक्का मुनाफ़ा", sign: 0 }, { text: " है। " },
      { text: "SEBI नंबर जुड़ने के बाद मिलेगा।", sign: 1 }, { text: " ₹4,999 भेजें: " }, { text: "rahul.k77@okbank।", sign: 2 }, { text: " " },
      { text: "सिर्फ़ 3 सीटें, शाम 6 बजे बंद।", sign: 3 },
    ],
    signs: [
      { h: "मुनाफ़े की गारंटी कोई नहीं दे सकता", p: "SEBI-पंजीकृत सलाहकार मुनाफ़े का वादा नहीं कर सकते। पक्का आंकड़ा रुकने का कारण है।" },
      { h: "नंबर पहले मिलना चाहिए", p: "भारत में निवेश सलाहकार के पास SEBI पंजीकरण होना ज़रूरी है। पैसे देने से पहले नंबर मांगें, फिर जांचें।" },
      { h: "निजी UPI ID", p: "यह पैसा किसी व्यक्ति को जाता है, फर्म को नहीं। SEBI ने पंजीकृत फर्मों से कहा है कि उनकी UPI ID में बैंक के नाम से पहले \"@valid\" हो। कोई भी UPI ID आप SEBI Check पर देख सकते हैं।" },
      { h: "तुरंत करने का दबाव", p: "आखिरी सीट और समय सीमा आपको जांचने से रोकने के लिए होती हैं। फिर भी समय लें।" },
    ],
    faqTitle: "भरोसा करने से पहले",
    faq: [
      { q: "क्या \"रिकॉर्ड मेल खाते हैं\" का मतलब टिप सुरक्षित है?", a: "नहीं। इसका मतलब है कि विवरण रिकॉर्ड से मिलते हैं। ठग असली सलाहकारों के नाम और नंबर की नकल करते हैं, इसलिए हमेशा SEBI रिकॉर्ड में दिए गए फ़ोन या ईमेल से संपर्क करें।" },
      { q: "आप मेरे संदेश का क्या करते हैं?", a: "हमारा सर्वर उसे पढ़ता है, जांचता है, परिणाम भेजता है और भूल जाता है। हम उसे कभी नहीं सहेजते। अगर आप परिणाम सहेजना चुनें, तो हम परिणाम और दावे 30 दिन रखते हैं, संदेश नहीं।" },
      { q: "डेटा कहां से आता है?", a: "शेयर सूची NSE की अपनी फ़ाइल की प्रति है। SEBI रजिस्टर अभी एक छोटा बनावटी नमूना है, क्योंकि SEBI रजिस्टर को एक फ़ाइल में प्रकाशित नहीं करता। पेज के ऊपर और हर परिणाम पर दोनों का लेबल लगा है।" },
      { q: "\"पुष्टि नहीं हो सकी\" क्यों दिखता है?", a: "जब सूची में ज़रूरी जानकारी नहीं होती, या हमारी प्रति पुरानी या केवल नमूना है, तो हम अंदाज़ा लगाने के बजाय यही बताते हैं।" },
      { q: "क्या यह निवेश सलाह है?", a: "नहीं। Asli एक शुरुआती प्रोटोटाइप है जो दावों को सूचियों से मिलाता है। यह कभी खरीदने या बेचने को नहीं कहता।" },
    ],
    ctaTitle: "टिप आई है? उसे रोशनी में देखें",
    ctaLead: "पैसा भेजने से पहले, बस कुछ सेकंड।",
    footerBlurb: "Asli निवेश टिप को सूचियों से मिलाकर सबूत दिखाता है। Inceptrix 3.0 के लिए बना शुरुआती प्रोटोटाइप।",
    footerCols: [
      { h: "Asli", links: [["यह कैसे काम करता है", "/#how"], ["टिप जांचें", "/#checker"], ["सहेजी गई जांच", "/saved"], ["गोपनीयता", "/privacy"]] },
      { h: "खुद जांचें", links: [["SEBI का सलाहकार रजिस्टर", LINKS.register], ["UPI ID के लिए SEBI Check", LINKS.sebiCheck], ["NSE India", LINKS.nse]] },
      { h: "अगर पैसे जा चुके हैं", links: [["1930 पर कॉल करें", LINKS.helpline], ["साइबर धोखाधड़ी की शिकायत", LINKS.cyber]] },
    ],
  },
};

/** The sample message as one piece of text, for "Check this message". */
export const sampleTip = (lang: Lang) => LANDING[lang].tip.map((p) => p.text).join("");
