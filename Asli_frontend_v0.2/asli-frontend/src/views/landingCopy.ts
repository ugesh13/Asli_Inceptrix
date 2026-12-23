import type { Lang } from "../i18n";

/**
 * Words for the landing sections, English and Hindi. Everything here is true of what Asli does today:
 * no invented numbers, customers or claims (PRODUCT.md). Hindi needs a native speaker's review.
 */
interface Copy {
  heroA: string; heroB: string; ctaCheck: string; ctaHow: string;
  checkerTitle: string; checkerLead: string; examplesTitle: string; screenshotsOff: string;
  ledgerTitle: string; ledgerLead: string; ledgerHead: [string, string, string]; ledger: { claim: string; list: string; get: string }[];
  flagsTitle: string; flagsLead: string; flagsHint: string; tipFrom: string;
  /** The sample message. `flag` marks a phrase that can be opened. */
  tip: { text: string; flag?: number }[]; flags: { h: string; p: string }[];
  faqTitle: string; faq: { q: string; a: string }[];
  ctaTitle: string; ctaLead: string;
  footerBlurb: string; footerCols: { h: string; links: [string, string][] }[];
}

const SEBI = "https://www.sebi.gov.in/", NSE = "https://www.nseindia.com/";

export const LANDING: Record<Lang, Copy> = {
  en: {
    heroA: "Check the tip", heroB: "before you pay",
    ctaCheck: "Check a tip",
    ctaHow: "See how it works",
    checkerTitle: "Paste the message. See what holds up.",
    checkerLead: "Any forwarded WhatsApp or Telegram tip works. No account needed.",
    examplesTitle: "No tip handy? Try one of these",
    screenshotsOff: "Reading screenshots is switched off on this site right now. Copy the text from the message and paste it instead.",
    ledgerTitle: "Every claim is checked against a list",
    ledgerLead: "You never get a score. You get each claim, what we compared it with, and what we found.",
    ledgerHead: ["In the message", "Compared with", "What you see"],
    ledger: [
      { claim: "SEBI registration number", list: "Our copy of SEBI's register", get: "The name, status and expiry date on that number" },
      { claim: "Adviser or analyst name", list: "The name on that registration", get: "Whether the number belongs to someone else" },
      { claim: "Phone, email or website", list: "The contact details on that record", get: "A warning if the message uses different ones" },
      { claim: "Share symbol", list: "NSE's list of shares", get: "The company behind it, or that it isn't listed" },
    ],
    flagsTitle: "Read it like someone who has seen it before",
    flagsLead: "This is a made-up tip with four common warning signs in it.",
    flagsHint: "Choose a highlighted phrase",
    tipFrom: "Stock Winners VIP, sample message",
    tip: [
      { text: "Dear member, our expert has a " }, { text: "guaranteed 40% return", flag: 0 }, { text: " this month. " },
      { text: "SEBI number shared after joining", flag: 1 }, { text: ". Pay ₹4,999 to " }, { text: "rahul.k77@okbank", flag: 2 }, { text: ". " },
      { text: "Only 3 seats left, closing at 6 pm", flag: 3 }, { text: "." },
    ],
    flags: [
      { h: "Nobody can guarantee a return", p: "SEBI-registered advisers are not allowed to promise profits. A fixed number is a reason to stop." },
      { h: "The number should come first", p: "Investment advisers in India must hold a SEBI registration. Ask for it before you pay, then check it." },
      { h: "A personal UPI ID", p: "The money goes to a person, not a firm. Compare the payee name in your UPI app with the name on the register." },
      { h: "Pressure to act now", p: "Countdowns and last seats are there to stop you from checking. Take the time anyway." },
    ],
    faqTitle: "Before you rely on it",
    faq: [
      { q: "Does \"Records match\" mean the tip is safe?", a: "No. It means the details match a record. Scammers copy real advisers' names and numbers, so always contact the adviser using the phone or email in SEBI's record, not the one in the message." },
      { q: "What do you do with my message?", a: "Our server reads it, checks it, sends the result back and forgets it. We only keep a result if you choose to save it, and then only for 30 days." },
      { q: "Where does the data come from?", a: "The share list is a copy of NSE's own file. The SEBI register is a small made-up sample for now, because SEBI doesn't publish the register as a single file. Both are labelled at the top of the page and on every result." },
      { q: "Is this investment advice?", a: "No. Asli is an early prototype that compares claims with lists. It never tells you to buy or sell." },
      { q: "Why does it say \"Can't confirm\"?", a: "When a list doesn't contain what we need, or our copy is only a sample, we say so instead of guessing." },
    ],
    ctaTitle: "Got a tip? Hold it up to the light",
    ctaLead: "It takes a few seconds, before any money moves.",
    footerBlurb: "Asli compares investment tips with lists and shows the evidence. An early prototype built for Inceptrix 3.0.",
    footerCols: [
      { h: "Asli", links: [["How it works", "/#how"], ["Check a tip", "/#checker"], ["Saved check", "/saved"], ["Privacy", "/privacy"]] },
      { h: "Check it yourself", links: [["SEBI", SEBI], ["NSE India", NSE], ["Report cyber fraud", "https://cybercrime.gov.in/"]] },
    ],
  },
  hi: {
    heroA: "पैसे देने से पहले", heroB: "टिप जांचें",
    ctaCheck: "टिप जांचें",
    ctaHow: "देखें यह कैसे काम करता है",
    checkerTitle: "संदेश पेस्ट करें। देखें क्या सही निकलता है।",
    checkerLead: "WhatsApp या Telegram पर आई कोई भी टिप चलेगी। खाता बनाने की ज़रूरत नहीं।",
    examplesTitle: "टिप नहीं है? इनमें से एक आज़माएं",
    screenshotsOff: "इस साइट पर अभी स्क्रीनशॉट पढ़ना बंद है। संदेश का टेक्स्ट कॉपी करके पेस्ट करें।",
    ledgerTitle: "हर दावा एक सूची से मिलाया जाता है",
    ledgerLead: "कोई स्कोर नहीं। हर दावे के साथ दिखता है कि हमने उसे किससे मिलाया और क्या मिला।",
    ledgerHead: ["संदेश में", "किससे मिलाया", "आपको क्या दिखेगा"],
    ledger: [
      { claim: "SEBI पंजीकरण संख्या", list: "SEBI रजिस्टर की हमारी प्रति", get: "उस नंबर पर दर्ज नाम, स्थिति और अंतिम तारीख" },
      { claim: "सलाहकार या विश्लेषक का नाम", list: "उस पंजीकरण पर दर्ज नाम", get: "क्या नंबर किसी और का है" },
      { claim: "फ़ोन, ईमेल या वेबसाइट", list: "उस रिकॉर्ड के संपर्क विवरण", get: "संदेश में अलग संपर्क हो तो चेतावनी" },
      { claim: "शेयर का सिंबल", list: "NSE की शेयर सूची", get: "उसके पीछे की कंपनी, या यह कि वह सूचीबद्ध नहीं है" },
    ],
    flagsTitle: "इसे ऐसे पढ़ें जैसे पहले देख चुके हों",
    flagsLead: "यह एक बनावटी टिप है जिसमें चार आम चेतावनी संकेत हैं।",
    flagsHint: "रंगे हुए किसी हिस्से को चुनें",
    tipFrom: "Stock Winners VIP, नमूना संदेश",
    tip: [
      { text: "प्रिय सदस्य, हमारे विशेषज्ञ के पास इस महीने " }, { text: "40% पक्का मुनाफ़ा", flag: 0 }, { text: " है। " },
      { text: "SEBI नंबर जुड़ने के बाद मिलेगा", flag: 1 }, { text: "। ₹4,999 भेजें: " }, { text: "rahul.k77@okbank", flag: 2 }, { text: "। " },
      { text: "सिर्फ़ 3 सीटें, शाम 6 बजे बंद", flag: 3 }, { text: "।" },
    ],
    flags: [
      { h: "मुनाफ़े की गारंटी कोई नहीं दे सकता", p: "SEBI-पंजीकृत सलाहकार मुनाफ़े का वादा नहीं कर सकते। पक्का आंकड़ा रुकने का कारण है।" },
      { h: "नंबर पहले मिलना चाहिए", p: "भारत में निवेश सलाहकार के पास SEBI पंजीकरण होना ज़रूरी है। पैसे देने से पहले मांगें, फिर जांचें।" },
      { h: "निजी UPI ID", p: "पैसा किसी व्यक्ति को जाता है, फर्म को नहीं। UPI ऐप में दिखा नाम रजिस्टर के नाम से मिलाएं।" },
      { h: "तुरंत करने का दबाव", p: "आखिरी सीट और समय सीमा आपको जांचने से रोकने के लिए होती हैं। फिर भी समय लें।" },
    ],
    faqTitle: "भरोसा करने से पहले",
    faq: [
      { q: "क्या \"रिकॉर्ड मेल खाते हैं\" का मतलब टिप सुरक्षित है?", a: "नहीं। इसका मतलब है कि विवरण रिकॉर्ड से मिलते हैं। ठग असली सलाहकारों के नाम और नंबर की नकल करते हैं, इसलिए हमेशा SEBI रिकॉर्ड में दिए गए फ़ोन या ईमेल से संपर्क करें।" },
      { q: "आप मेरे संदेश का क्या करते हैं?", a: "हमारा सर्वर उसे पढ़ता है, जांचता है, परिणाम भेजता है और भूल जाता है। परिणाम तभी रखा जाता है जब आप सहेजना चुनें, और केवल 30 दिन।" },
      { q: "डेटा कहां से आता है?", a: "शेयर सूची NSE की अपनी फ़ाइल की प्रति है। SEBI रजिस्टर अभी एक छोटा बनावटी नमूना है, क्योंकि SEBI रजिस्टर को एक फ़ाइल में प्रकाशित नहीं करता। दोनों पर हर जगह लेबल लगा है।" },
      { q: "क्या यह निवेश सलाह है?", a: "नहीं। Asli एक शुरुआती प्रोटोटाइप है जो दावों को सूचियों से मिलाता है। यह कभी खरीदने या बेचने को नहीं कहता।" },
      { q: "\"पुष्टि नहीं हो सकी\" क्यों दिखता है?", a: "जब सूची में ज़रूरी जानकारी नहीं होती या हमारी प्रति केवल नमूना है, तो हम अंदाज़ा लगाने के बजाय यही बताते हैं।" },
    ],
    ctaTitle: "टिप आई है? उसे रोशनी में देखें",
    ctaLead: "पैसा भेजने से पहले, बस कुछ सेकंड।",
    footerBlurb: "Asli निवेश टिप को सूचियों से मिलाकर साक्ष्य दिखाता है। Inceptrix 3.0 के लिए बना शुरुआती प्रोटोटाइप।",
    footerCols: [
      { h: "Asli", links: [["यह कैसे काम करता है", "/#how"], ["टिप जांचें", "/#checker"], ["सहेजी गई जांच", "/saved"], ["गोपनीयता", "/privacy"]] },
      { h: "खुद जांचें", links: [["SEBI", SEBI], ["NSE India", NSE], ["साइबर धोखाधड़ी की रिपोर्ट", "https://cybercrime.gov.in/"]] },
    ],
  },
};
