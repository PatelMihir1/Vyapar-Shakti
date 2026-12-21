import { Language } from '../types/domain.js';
import { calculateFeasibility, calculateLoanDetails, formatINR } from './financeEngine.js';
import { GRAM_KB } from './gramsathi/knowledgeBase.js';
import { OFFLINE_QA_KB } from './gramsathi/offlineQaKb.js';
import { normalizeDigits, prepareForSpeech } from './gramsathi/numberToWords.js';

// GramSathi AI v3 semantic TF-IDF + character 3-gram matcher over 16 offline Q&A topics
function tokenizeNgrams(text: string): Set<string> {
  const low = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const words = low.split(/\s+/).filter((w) => w.length >= 2);
  const set = new Set<string>(words);
  const compact = words.join(' ');
  for (let i = 0; i <= compact.length - 3; i++) {
    set.add('#' + compact.slice(i, i + 3));
  }
  return set;
}

export function matchOfflineQA(
  query: string,
  lang: Language,
  minScore = 0.24
): { id: string; score: number; answer: string } | null {
  const entries = OFFLINE_QA_KB.entries || [];
  if (!entries.length) return null;
  const qFeats = tokenizeNgrams(query);
  if (!qFeats.size) return null;
  const qLow = String(query || '').toLowerCase();
  let best: (typeof entries)[number] | null = null;
  let bestScore = 0;
  for (const e of entries) {
    const tags = e.tags || [];
    const exactBoost = tags.some((t) => t.length >= 4 && qLow.includes(t.toLowerCase())) ? 0.35 : 0;
    const tFeats = tokenizeNgrams(tags.join(' '));
    let inter = 0;
    for (const f of qFeats) {
      if (tFeats.has(f)) inter++;
    }
    const denom = Math.sqrt(qFeats.size * (tFeats.size || 1));
    const score = inter / denom + exactBoost;
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  if (best && bestScore >= minScore) {
    return {
      id: best.id,
      score: Math.round(bestScore * 1000) / 1000,
      answer: best.answer[lang] || best.answer.en,
    };
  }
  return null;
}

export interface GramSathiHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GramSathiPlanContext {
  locationName?: string | null;
  radiusKm?: number;
  availableMargin?: number | null;
  businessType?: string | null;
  selectedBusiness?: string | null;
  hasSpace?: boolean | null;
  dailyCustomers?: number;
  sellingPrice?: number;
  productCost?: number;
  rent?: number;
  electricity?: number;
  transport?: number;
  employees?: number;
  otherExpenses?: number;
  observedHouseholds?: number | null;
  observedCompetitorsCount?: number | null;
}

export interface GramSathiUnderstanding {
  detectedLanguage: Language;
  intent: string;
  intentLabel: { en: string; hi: string; gu: string };
  detectedIntents: string[];
  margin: number | null;
  marginSource: 'message' | 'history' | 'plan' | 'default';
  sectorId: string;
  sectorName: string;
  comparedSectorId: string | null;
  location: string;
  problemFocus: string | null;
  summary: { en: string; hi: string; gu: string };
}

export interface GramSathiFeasibilitySnapshot {
  location: string;
  regionKey: string;
  sectorId: string;
  sectorIcon: string;
  sectorName: string;
  expectedNetMarginPct: number;
  breakEvenMonths: number;
  marketReach: {
    population5to10km: number;
    households5to10km: number;
    targetHouseholds: number;
    summary: string;
    channels: string[];
  };
  opportunities: string[];
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  threats: {
    seasonalRisk: string;
    sectorThreats: string[];
    mitigation: string[];
  };
  competitors: {
    estimatedCount: number;
    saturationLevel: 'low' | 'medium' | 'high';
    saturationLabel: string;
    summary: string;
  };
  productValue: {
    localMonthlyMarket: number;
    unitEconomics: string;
    pricingStrategy: string;
    summary: string;
  };
  roadmap: string[];
}

export interface GramSathiCapitalSplit {
  fixedAssets: number;
  fixedAssetsPct: number;
  workingCapital: number;
  workingCapitalPct: number;
  emergencyReserve: number;
  emergencyReservePct: number;
  setupLicense: number;
  setupLicensePct: number;
  estMonthlyRevenue: number;
  estMonthlyOpCost: number;
  estMonthlyProfitBeforeEmi: number;
  monthlyEmiEquivalent: number;
  estMonthlySurplusAfterEmi: number;
}

export interface GramSathiReply {
  reply: string;
  speechText: string;
  source: 'gramsathi_ai';
  model: string;
  intent: string;
  understood: GramSathiUnderstanding;
  suggestedFollowUps: [string, string];
  capitalSplit: GramSathiCapitalSplit;
  feasibilityReport: GramSathiFeasibilitySnapshot;
}

// Mixed-language hints from GramSathi AI NLP engine
const GUJLISH_WORDS = new Set([
  'chhe', 'che', 'hu', 'tame', 'tamne', 'tamaru', 'tamari', 'tamaro', 'mari', 'maru', 'maro',
  'pase', 'rupiya', 'dhandho', 'dhandha', 'vyapar', 'karvu', 'karvo', 'shuru', 'kema', 'kem',
  'shu', 'su', 'ketli', 'ketlo', 'ketla', 'gam', 'gaam', 'lon', 'vyaj', 'hapto', 'mahina', 'varsh',
  'madad', 'namaste', 'kemcho', 'aapo', 'jovo', 'janavo', 'lakh', 'hajar', 'pachas', 'nuksan',
  'nafo', 'bajar', 'grahak', 'yojana', 'sarkari', 'mahiti', 'rasto', 'saaru', 'saru', 'nathi',
  'joye', 'joiye', 'banavu', 'vechvu', 'kharidvu', 'bhav', 'udhar', 'udhari',
]);

const HINGLISH_WORDS = new Set([
  'hai', 'hain', 'mera', 'meri', 'mere', 'paas', 'rupaye', 'rupaiye', 'rupya', 'paise', 'dhandha',
  'vyapar', 'karna', 'karni', 'shuru', 'kaise', 'kya', 'kitna', 'kitni', 'kitne', 'gaon', 'ganv',
  'chahiye', 'milega', 'milegi', 'milta', 'byaj', 'kist', 'mahine', 'saal', 'madad', 'bataiye',
  'batao', 'batana', 'salah', 'faida', 'fayda', 'nuksan', 'munafa', 'bazar', 'grahak', 'sarkari',
  'jankari', 'karun', 'karu', 'kholna', 'bechna', 'kharch', 'bachat', 'namaskar', 'dhanyavad',
  'mujhe', 'hamara', 'hum', 'nahi', 'accha', 'chhota', 'bada', 'udhar', 'udhari', 'bikri',
]);

const SPOKEN_NUM_WORDS: Record<string, number> = {
  half: 0.5, aadha: 0.5, ardho: 0.5, 'आधा': 0.5, 'અડધો': 0.5, 'અડધી': 0.5,
  one: 1, ek: 1, 'एक': 1, 'એક': 1,
  two: 2, do: 2, be: 2, 'दो': 2, 'બે': 2,
  three: 3, teen: 3, tran: 3, 'तीन': 3, 'ત્રણ': 3,
  four: 4, char: 4, 'चार': 4, 'ચાર': 4,
  five: 5, panch: 5, paanch: 5, 'पांच': 5, 'पाँच': 5, 'પાંચ': 5,
  ten: 10, das: 10, dosh: 10, 'दस': 10, 'દસ': 10,
  fifteen: 15, pandrah: 15, pandar: 15, 'पंद्रह': 15, 'પંદર': 15,
  twenty: 20, bees: 20, vis: 20, 'बीस': 20, 'વીસ': 20,
  twentyfive: 25, pachis: 25, pachchis: 25, 'पच्चीस': 25, 'પચ્ચીસ': 25,
  thirty: 30, tees: 30, tris: 30, 'तीस': 30, 'ત્રીસ': 30,
  forty: 40, chalis: 40, 'चालीस': 40, 'ચાલીસ': 40,
  fifty: 50, pachas: 50, 'पचास': 50, 'પચાસ': 50,
  seventy: 70, sattar: 70, 'सत्तर': 70, 'સિત્તેર': 70,
  hundred: 100, sau: 100, so: 100, 'सौ': 100, 'સો': 100,
  dedh: 1.5, 'डेढ़': 1.5, 'દોઢ': 1.5,
  dhai: 2.5, 'ढाई': 2.5, 'અઢી': 2.5,
};

// Map Vyapar Shakti 12 category slugs -> GramSathi AI 14 sector IDs
const SLUG_TO_GRAM_SECTOR: Record<string, string> = {
  dairy: 'dairy',
  grocery: 'retail',
  retail: 'retail',
  tailoring: 'textiles',
  agriculture: 'agro',
  'food-processing': 'food',
  poultry: 'poultry',
  'mobile-repair': 'digital',
  services: 'digital',
  manufacturing: 'welding',
  'transport-delivery': 'agro',
  'other-rural': 'handicraft',
};

const INTENT_LABELS: Record<string, { en: string; hi: string; gu: string }> = {
  greeting: { en: 'Greeting', hi: 'नमस्ते', gu: 'નમસ્તે' },
  problem_diagnosis: { en: 'Solving a Business Problem', hi: 'व्यापार समस्या का समाधान', gu: 'ધંધાની સમસ્યાનો ઉકેલ' },
  scheme_comparison: { en: 'Comparing Loan Schemes', hi: 'योजनाओं की तुलना', gu: 'યોજનાઓની સરખામણી' },
  scheme_boundary: { en: '₹1.40L Scheme Boundary', hi: '₹1.40 लाख सीमा नियम', gu: '₹1.40 લાખ સીમા નિયમ' },
  business_comparison: { en: 'Comparing Two Businesses', hi: 'दो व्यवसायों की तुलना', gu: 'બે ધંધાની સરખામણી' },
  loan_calculation: { en: 'Loan & Scheme Eligibility', hi: 'लोन व पात्रता गणना', gu: 'લોન અને પાત્રતા ગણતરી' },
  emi_repayment: { en: 'Quarterly EMI & Repayment', hi: 'तिमाही किस्त व भुगतान', gu: 'ત્રિમાસિક હપ્તો અને ચુકવણી' },
  moratorium: { en: 'Moratorium Grace Period', hi: 'मोरेटोरियम छूट अवधि', gu: 'મોરેટોરિયમ છૂટ સમય' },
  documents: { en: 'Documents & Where to Apply', hi: 'दस्तावेज़ व आवेदन प्रक्रिया', gu: 'દસ્તાવેજ અને અરજી' },
  training: { en: 'Free RSETI / KVK Training', hi: 'मुफ्त प्रशिक्षण (RSETI/KVK)', gu: 'મફત તાલીમ (RSETI/KVK)' },
  budget_split: { en: 'Capital & Working Cash Split', hi: 'बजट व कार्यशील पूंजी विभाजन', gu: 'બજેટ અને કાર્યશીલ મૂડી' },
  reduce_investment: { en: 'Lowering Startup Cost', hi: 'शुरुआती खर्च कम करना', gu: 'શરૂઆતી ખર્ચ ઘટાડવો' },
  profit_margin: { en: 'Profit & Break-Even', hi: 'मुनाफा व ब्रेक-ईवन', gu: 'નફો અને બ્રેક-ઈવન' },
  how_many_customers: { en: 'Customers Needed / Break-Even', hi: 'ज़रूरी ग्राहक संख्या', gu: 'જરૂરી ગ્રાહકોની સંખ્યા' },
  swot: { en: 'Budget SWOT Analysis', hi: 'SWOT विश्लेषण', gu: 'SWOT વિશ્લેષણ' },
  threats_risks: { en: 'Local Risks & Safety Plan', hi: 'स्थानीय जोखिम व बचाव', gu: 'સ્થાનિક જોખમો અને ઉપાય' },
  competitors: { en: 'Competition & Market Gap', hi: 'प्रतिस्पर्धा और अंतर', gu: 'હરીફાઈ અને તક' },
  pricing: { en: 'Smart Local Pricing', hi: 'उचित दाम निर्धारण', gu: 'યોગ્ય ભાવ નક્કી કરવો' },
  market_reach: { en: '5–10 km Market Reach', hi: '5–10 किमी बाजार पहुँच', gu: '5–10 કિમી બજાર પહોંચ' },
  roadmap: { en: '5-Step Action Roadmap', hi: '5-कदम रोडमैप', gu: '5 પગલાંનો રોડમેપ' },
  business_idea: { en: 'Best Business Ideas for Budget', hi: 'बजट अनुसार व्यवसाय सुझाव', gu: 'બજેટ મુજબ ધંધાના સૂચનો' },
  why_recommended: { en: 'Why This Business Fits', hi: 'यह व्यवसाय क्यों उपयुक्त है', gu: 'આ ધંધો કેમ યોગ્ય છે' },
  feasibility_full: { en: 'Complete Feasibility Summary', hi: 'पूर्ण व्यवहार्यता रिपोर्ट', gu: 'સંપૂર્ણ શક્યતા રિપોર્ટ' },
  multi_intent: { en: 'Combined Multi-Topic Answer', hi: 'संयुक्त प्रश्नों का उत्तर', gu: 'એકસાથે અનેક પ્રશ્નોના જવાબ' },
  offline_qa: { en: 'GramSathi Offline Knowledge Answer', hi: 'ग्रामसाथी ऑफ़लाइन उत्तर', gu: 'ગ્રામસાથી ઓફલાઈન જવાબ' },
  clarify: { en: 'Understanding Your Need', hi: 'आपकी ज़रूरत समझना', gu: 'તમારી જરૂરિયાત સમજવી' },
};

const REAL_WORLD_PROBLEMS: Array<{
  id: string;
  kws: string[];
  reply: (ctx: { sectorName: string; location: string; margin: number; lang: Language }) => string;
}> = [
  {
    id: 'udhaar_credit',
    kws: ['udhar', 'udhari', 'credit lock', 'payment pending', 'not paying', 'उधार', 'उधारी', 'पैसा अटक', 'પૈસા અટક', 'ઉધાર', 'ઉધારી'],
    reply: ({ sectorName, lang }) =>
      lang === 'gu'
        ? `ઉધારીમાં પૈસા અટકવાની સમસ્યા ગામડાના ${sectorName} માં સૌથી મોટું જોખમ છે. તરત કરવા જેવા 3 ઉપાય:\n• નિયમ બનાવો: માસિક સ્ટોકના 10% થી વધુ ઉધાર ક્યારેય ન આપો.\n• દરેક ઉધારની રકમ, તારીખ અને પરત તારીખ એક નાની ડાયરીમાં લખો અને ગ્રાહકને પણ જણાવો.\n• નાના રોકડ પેક (₹10–₹50) અને UPI QR રાખો — નિયમિત રોકડ આપનારને 2% નાનું ડિસ્કાઉન્ટ અથવા મફત ડિલિવરી આપો.`
        : lang === 'hi'
        ? `उधारी में पूंजी अटकना ग्रामीण ${sectorName} में नुकसान का सबसे बड़ा कारण है। इसे रोकने के 3 तुरंत उपाय:\n• पक्का नियम रखें: कुल मासिक स्टॉक के 10% से ज्यादा उधार कभी न दें।\n• हर उधारी को तारीख और नाम के साथ डायरी में लिखें और हफ्ते के अंत में प्यार से याद दिलाएँ।\n• ₹10–₹50 के छोटे पैक और UPI QR रखें; तुरंत नकद भुगतान पर हल्की सुविधा या होम डिलीवरी दें।`
        : `Getting cash stuck in informal credit (udhaar) is one of the biggest causes of cash trouble in rural ${sectorName}. 3 immediate fixes:\n• Set a strict cap: never lend more than 10% of monthly stock on credit.\n• Record every pending balance with date and agreed payback day in a simple notebook.\n• Offer small ₹10–₹50 cash packs plus a UPI QR stand — reward instant cash buyers with small loyalty perks instead of giving credit.`,
  },
  {
    id: 'low_sales',
    kws: ['low sales', 'no customer', 'no buyers', 'less customer', 'slow business', 'shop not running', 'not selling', 'बिक्री कम', 'ग्राहक नहीं', 'धंधा नहीं चल', 'વેચાણ ઓછું', 'ગ્રાહક નથી', 'ધંધો નથી ચાલ', 'dukan nahi chal', 'bikri kam'],
    reply: ({ sectorName, location, lang }) =>
      lang === 'gu'
        ? `${location} માં તમારા ${sectorName} નું વેચાણ ઓછું છે — પહેલા કારણ તપાસો અને આ 4 પગલાં લો:\n• 10 નજીકના પરિવારોને પૂછો: તેઓ કઈ વસ્તુ બીજેથી ખરીદે છે અને કેમ (ભાવ, ગુણવત્તા કે સમય)?\n• સૌથી વધુ વેચાતી 5 વસ્તુઓ હંમેશા તૈયાર રાખો અને દુકાનનો સમય નિશ્ચિત રાખો.\n• WhatsApp અને ફોન પર ઓર્ડર લઈ નજીકના ફળિયામાં મફત/નાના ભાવે ડિલિવરી શરૂ કરો.\n• સાપ્તાહિક હાટ અથવા નજીકના સ્વસહાય જૂથ (SHG) સાથે જોડાઈને ગ્રાહકો વધારો.`
        : lang === 'hi'
        ? `${location} में आपके ${sectorName} की बिक्री धीमी है — इसे सुधारने के लिए पहले कारण पहचानें और ये 4 कदम उठाएँ:\n• पास के 10 परिवारों से सीधे पूछें: वे सामान दूसरी जगह से क्यों लेते हैं (दाम, ताज़गी, या समय)?\n• सबसे ज़्यादा बिकने वाली 5 चीज़ें कभी खत्म न होने दें और रोज़ समय पर दुकान खोलें।\n• WhatsApp/फ़ोन ऑर्डर लेकर पास के मजरों व घरों तक डिलीवरी शुरू करें।\n• साप्ताहिक हाट और स्थानीय महिला समूह (SHG) से जुड़कर नए नियमित ग्राहक बनाएँ।`
        : `When sales feel slow in your ${sectorName} at ${location}, diagnose the real reason first and act on these 4 steps:\n• Ask 10 nearby households honestly why they buy elsewhere (price, freshness, timing, or credit).\n• Never run out of your top 5 fast-moving items and keep predictable opening hours every day.\n• Add WhatsApp/phone pre-orders and simple doorstep delivery to nearby hamlets.\n• Partner with your weekly haat or local SHG/Sakhi Mandal to bring repeat group orders.`,
  },
  {
    id: 'power_spoilage',
    kws: ['power cut', 'electricity', 'no light', 'spoiling', 'spoil', 'rotten', 'milk spoil', 'बिजली', 'खराब हो रहा', 'સડી', 'બગડી', 'વીજળી', 'light nahi'],
    reply: ({ sectorName, lang }) =>
      lang === 'gu'
        ? `વીજળી કાપથી ${sectorName} નો માલ બગડવાનું જોખમ ઘટાડવા માટે:\n• નાનો ઇન્વર્ટર/બેટરી બેકઅપ રાખો (ખર્ચ ≈ ₹12,000–₹18,000) — અથવા મોટા ખર્ચ પહેલા સ્થાનિક ફીડરનો સમય તપાસો.\n• દૂધ કે જલ્દી બગડતો માલ સવાર-સાંજ બે નાના બેચમાં લો જેથી ઓછો સ્ટોક રાખવો પડે.\n• વધેલો માલ દહીં, છાશ, પનીર કે પેક્ડ નાસ્તા જેવી ટકાઉ બનાવટોમાં ફેરવી નુકસાન બચાવો.`
        : lang === 'hi'
        ? `बिजली कटौती से ${sectorName} का माल खराब होने से बचाने के लिए:\n• छोटा इनवर्टर/बैटरी बैकअप (₹12,000–₹18,000) रखें, और पहले गाँव में दिन की बिजली का पक्का समय जाँच लें।\n• जल्दी खराब होने वाला माल दिन में दो छोटे बैच में मंगवाएँ ताकि स्टॉक कम बचे।\n• बचे हुए माल (जैसे दूध) को दही, छाछ या पनीर बनाकर बेचें ताकि नुकसान न हो।`
        : `To protect your ${sectorName} from power cuts and spoilage:\n• Budget a compact inverter/battery backup (approx. ₹12,000–₹18,000) and verify local daytime feeder hours.\n• Buy perishable stock in smaller morning/evening batches instead of storing excess.\n• Convert surplus perishables into longer-life products (e.g., curd, buttermilk, paneer, or dried snacks) instead of losing them.`,
  },
  {
    id: 'price_war',
    kws: ['cheap price', 'lower price', 'price war', 'big competitor', 'competitor cutting', 'सस्ता बेच', 'कम दाम में', 'ભાવ ઘટાડી', 'સસ્તું વેચ'],
    reply: ({ sectorName, lang }) =>
      lang === 'gu'
        ? `હરીફોએ ભાવ ઘટાડ્યા હોય તો તરત ખોટમાં ભાવ ઘટાડશો નહીં! તેના બદલે ${sectorName} માં આ રીતે જીતો:\n• નાના અને પોસાય તેવા કોમ્બો પેક (₹20–₹50) આપો જ્યાં નફો જળવાઈ રહે.\n• સાચું વજન, ચોખ્ખું પેકિંગ અને સમયસર ઘરે ડિલિવરી આપી વિશ્વાસ જીતો.\n• જથ્થાબંધ ખરીદી માટે બીજા 1–2 સપ્લાયર સાથે ભાવ સરખાવો જેથી તમારી ખરીદ કિંમત ઘટે.`
        : lang === 'hi'
        ? `अगर आसपास का प्रतिस्पर्धी दाम घटा रहा है, तो घाटे में दाम न गिराएँ! ${sectorName} में ऐसे मुकाबला करें:\n• ₹20–₹50 के किफायती पैक या कॉम्बो दें जहाँ आपका मुनाफा सुरक्षित रहे।\n• सही तौल, साफ पैकिंग, विनम्र व्यवहार और समय पर घर डिलीवरी से भरोसा जीतें।\n• 2 अलग थोक विक्रेताओं से भाव तुलना करें ताकि आपकी खरीद लागत कम हो।`
        : `Don't match a competitor into a loss-making price war! Win in ${sectorName} with smart differentiation:\n• Introduce affordable ₹20–₹50 combo or starter packs that protect your unit margin.\n• Stand out on honest digital weight, hygiene, reliable hours, and doorstep delivery.\n• Compare 2–3 wholesale suppliers to cut your purchase cost instead of slashing your profit.`,
  },
  {
    id: 'loss_recovery',
    kws: ['making loss', 'in loss', 'losing money', 'business failing', 'failed', 'घाटा', 'नुकसान हो रहा', 'खोट', 'ખોટ', 'નુકસાન થાય', 'nuksan ho raha'],
    reply: ({ sectorName, lang }) =>
      lang === 'gu'
        ? `તમારા ${sectorName} માં ખોટ થઈ રહી હોય તો ગભરાશો નહીં — 7 દિવસમાં આ 4 તપાસ કરો:\n• રોજનો ખર્ચ અને વેચાણ અલગ લખો: ભાડું, વીજળી, બગાડ, ઉધારી અને ઘરવપરાશના પૈસા અલગ ગણો.\n• જે વસ્તુઓ પર નફો ઓછો છે અથવા બગડે છે તેને તરત બંધ કરો અને વધુ નફાવાળી 5 વસ્તુઓ પર ધ્યાન આપો.\n• નવી લોન લેતા પહેલા ખર્ચ ઘટાડો અને RSETI કે સ્થાનિક નિષ્ણાત પાસે 1-કલાકની સલાહ લો.\n• તમારી વેચાણ કિંમત અને રોજના ગ્રાહકો મને લખો — હું તરત બ્રેક-ઈવન ગણી આપીશ.`
        : lang === 'hi'
        ? `अगर आपके ${sectorName} में घाटा हो रहा है, तो घबराएँ नहीं — अगले 7 दिन में ये 4 जाँच करें:\n• घर के खर्च और दुकान के पैसे बिल्कुल अलग रखें; हर रोज़ की बिक्री, खरीद व उधारी लिखें।\n• जो सामान सबसे कम बिकता या खराब होता है उसे तुरंत बंद करें और मुनाफे वाली 5 चीज़ों पर ध्यान दें।\n• नई उधारी या बड़ा खर्च रोक दें; नजदीकी RSETI में मुफ्त मार्गदर्शन लें।\n• अपने रोज़ के ग्राहक, बिक्री दाम और लागत मुझे बताएं — मैं तुरंत आपका ब्रेक-ईवन निकाल दूँगा।`
        : `If your ${sectorName} is losing money, pause big purchases and run this 7-day check:\n• Separate household spending from shop cash immediately and write down every daily sale, purchase, and credit.\n• Stop stocking slow-moving or high-spoilage items and focus on your top 5 profitable items.\n• Do not take extra informal debt — talk to your local RSETI mentor for free review.\n• Share your daily customers, selling price, and unit cost with me and I will calculate your exact break-even right now.`,
  },
];

function detectLanguage(text: string, fallback: Language): Language {
  const t = String(text || '').trim();
  if (!t) return fallback;
  const guChars = (t.match(/[\u0A80-\u0AFF]/g) || []).length;
  const hiChars = (t.match(/[\u0900-\u097F]/g) || []).length;
  if (guChars > 0 && guChars >= hiChars) return 'gu';
  if (hiChars > 0) return 'hi';

  const words = t.toLowerCase().match(/[a-z]+/g) || [];
  let guScore = 0;
  let hiScore = 0;
  for (const w of words) {
    if (GUJLISH_WORDS.has(w)) guScore++;
    if (HINGLISH_WORDS.has(w)) hiScore++;
  }
  if (guScore >= 2 && guScore > hiScore) return 'gu';
  if (guScore === 1 && hiScore === 0 && words.some((w) => ['chhe', 'kem', 'shu', 'tamne', 'dhandho', 'rupiya', 'ketli', 'ketlo', 'joiye', 'maru', 'mari'].includes(w))) {
    return 'gu';
  }
  if (hiScore >= 2 && hiScore >= guScore) return 'hi';
  return fallback;
}

function extractMarginAmount(text: string): number | null {
  const norm = normalizeDigits(text || '').toLowerCase();
  const unitMatch = norm.match(
    /(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|करोड़|કરોડ|lakhs?|lac|लाख|લાખ|thousands?|k|हज़ार|हजार|હજાર|hajar)/
  );
  if (unitMatch) {
    const val = parseFloat(unitMatch[1].replace(/,/g, ''));
    const u = unitMatch[2];
    if (/^(crore|cr|करोड़|કરોડ)/.test(u)) return Math.round(val * 10000000);
    if (/^(lakh|lac|लाख|લાખ)/.test(u)) return Math.round(val * 100000);
    return Math.round(val * 1000);
  }
  for (const [w, val] of Object.entries(SPOKEN_NUM_WORDS)) {
    if (norm.includes(`${w} crore`) || norm.includes(`${w} करोड़`) || norm.includes(`${w} કરોડ`)) return Math.round(val * 10000000);
    if (norm.includes(`${w} lakh`) || norm.includes(`${w} lac`) || norm.includes(`${w} लाख`) || norm.includes(`${w} લાખ`)) return Math.round(val * 100000);
    if (norm.includes(`${w} thousand`) || norm.includes(`${w} hajar`) || norm.includes(`${w} हजार`) || norm.includes(`${w} हज़ार`) || norm.includes(`${w} હજાર`)) {
      return Math.round(val * 1000);
    }
  }
  const matches = norm.matchAll(/(?:₹|rs\.?\s*)?\s*(\d{1,3}(?:,\d{2,3})+|\d{4,8})(?:\.\d+)?/g);
  for (const rm of matches) {
    const num = parseFloat(rm[1].replace(/,/g, ''));
    if (num >= 1000 && num <= 50000000) return Math.round(num);
  }
  return null;
}

function extractSectors(text: string): string[] {
  const raw = String(text || '').toLowerCase();
  const hits: Array<{ id: string; pos: number }> = [];
  const aliases: Array<[string, string[]]> = [
    ['dairy', ['dairy', 'milk', 'doodh', 'dudh', 'डेयरी', 'दूध', 'ડેરી', 'દૂધ', 'daery']],
    ['retail', ['kirana', 'grocery', 'general store', 'retail', 'shop', 'किराना', 'राशन', 'દુકાન', 'કરિયાણ']],
    ['textiles', ['tailor', 'tailoring', 'stitch', 'textile', 'garment', 'clothes', 'सिलाई', 'कपड़', 'સિલાઈ', 'કપડ']],
    ['poultry', ['poultry', 'chicken', 'egg', 'hen', 'मुर्गी', 'पोल्ट्री', 'अंडा', 'મરઘ', 'પોલ્ટ્રી', 'ઈંડા']],
    ['agro', ['agri', 'agriculture', 'seed', 'fertilizer', 'farm', 'flour', 'chakki', 'खेती', 'कृषि', 'बीज', 'ખેતી', 'કૃષિ', 'બિયારણ']],
    ['food', ['bakery', 'papad', 'pickle', 'spice', 'food processing', 'masala', 'पापड़', 'अचार', 'मसाला', 'મસાલા', 'અથાણ', 'ખાદ્ય']],
    ['snacks', ['tea', 'chai', 'snack', 'tiffin', 'nast', 'चाय', 'नाश्ता', 'टिफिन', 'ચા', 'નાસ્તો', 'ટિફિન']],
    ['beauty', ['beauty', 'parlour', 'parlor', 'salon', 'ब्यूटी', 'पार्लर', 'सैलून', 'બ્યુટી', 'પાર્લર', 'સલૂન']],
    ['digital', ['mobile', 'repair', 'csc', 'computer', 'xerox', 'online', 'मोबाइल', 'रिपेयर', 'कंप्यूटर', 'મોબાઇલ', 'રિપેર', 'ઝેરોક્ષ']],
    ['welding', ['welding', 'manufactur', 'paper plate', 'agarbatti', 'detergent', 'निर्माण', 'अगरबत्ती', 'वेल्डिंग', 'વેલ્ડિંગ', 'ઉત્પાદન']],
    ['organic', ['vermicompost', 'organic', 'compost', 'जैविक', 'वर्मीकम्पोस्ट', 'ઓર્ગેનિક', 'ખાતર']],
    ['handicraft', ['handicraft', 'craft', 'artisan', 'हस्तशिल्प', 'હસ્તકલા']],
    ['water', ['ro water', 'water plant', 'mineral water', 'पानी प्लांट', 'પાણી પ્લાન્ટ']],
    ['goat', ['goat', 'bakri', 'बकरी', 'બકરી']],
  ];
  for (const [sid, kws] of aliases) {
    let bestPos = -1;
    for (const kw of kws) {
      const idx = raw.indexOf(kw);
      if (idx !== -1 && (bestPos === -1 || idx < bestPos)) bestPos = idx;
    }
    if (bestPos !== -1) hits.push({ id: sid, pos: bestPos });
  }
  // Check KB extra keywords if needed
  if (hits.length === 0) {
    for (const [sid, sec] of Object.entries(GRAM_KB.sectors) as Array<[string, any]>) {
      for (const kw of sec.keywords || []) {
        const idx = raw.indexOf(String(kw).toLowerCase());
        if (idx !== -1) {
          hits.push({ id: sid, pos: idx });
          break;
        }
      }
    }
  }
  hits.sort((a, b) => a.pos - b.pos);
  return [...new Set(hits.map((h) => h.id))];
}

function extractLocation(text: string): string | null {
  const raw = String(text || '').trim();
  const low = raw.toLowerCase();
  for (const [key, reg] of Object.entries(GRAM_KB.regions) as Array<[string, any]>) {
    if (key === 'default') continue;
    for (const kw of reg.keywords || []) {
      const k = String(kw).toLowerCase();
      if (k.length >= 3 && low.includes(k)) {
        return k.charAt(0).toUpperCase() + k.slice(1);
      }
    }
  }
  const m = raw.match(/(?:in|at|near|from)\s+([A-Z][a-zA-Z\s]{2,22}?)(?:\s+(?:village|block|district|taluka|tehsil)|[.,?]|$)/);
  if (m) {
    const c = m[1].trim();
    if (!['my', 'our', 'the', 'this', 'your'].includes(c.toLowerCase())) return c;
  }
  return null;
}

function matchRegion(location: string): [string, any] {
  const loc = String(location || '').toLowerCase();
  for (const [key, reg] of Object.entries(GRAM_KB.regions) as Array<[string, any]>) {
    if (key === 'default') continue;
    for (const kw of reg.keywords || []) {
      if (loc.includes(String(kw).toLowerCase())) return [key, reg];
    }
  }
  return ['default', GRAM_KB.regions.default];
}

function stableFactor(location: string, sectorId: string): number {
  if (!location) return 1.0;
  const s = `${location.trim().toLowerCase()}::${sectorId}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 0.88 + (((h >>> 0) % 256) / 255) * 0.27;
}

function buildCapitalSplit(
  projectCost: number,
  sec: any,
  quarterlyEmi: number
): GramSathiCapitalSplit {
  const fixedPct = 45;
  const wcPct = 35;
  const emgPct = 10;
  const licPct = 10;
  const fixedAssets = Math.round((projectCost * fixedPct) / 100);
  const workingCapital = Math.round((projectCost * wcPct) / 100);
  const emergencyReserve = Math.round((projectCost * emgPct) / 100);
  const setupLicense = Math.max(0, projectCost - fixedAssets - workingCapital - emergencyReserve);

  const opRatio = Number(sec.monthly_op_cost_ratio || 0.28);
  const netPct = Number(sec.expected_net_margin_pct || 18);
  const estMonthlyRevenue = Math.round(projectCost * (opRatio + netPct / 100));
  const estMonthlyOpCost = Math.round(projectCost * opRatio);
  const estMonthlyProfitBeforeEmi = Math.round((estMonthlyRevenue * netPct) / 100);
  const monthlyEmiEquivalent = Math.round(quarterlyEmi / 3);
  const estMonthlySurplusAfterEmi = estMonthlyProfitBeforeEmi - monthlyEmiEquivalent;

  return {
    fixedAssets,
    fixedAssetsPct: fixedPct,
    workingCapital,
    workingCapitalPct: wcPct,
    emergencyReserve,
    emergencyReservePct: emgPct,
    setupLicense,
    setupLicensePct: licPct,
    estMonthlyRevenue,
    estMonthlyOpCost,
    estMonthlyProfitBeforeEmi,
    monthlyEmiEquivalent,
    estMonthlySurplusAfterEmi,
  };
}

export function buildGramSathiFeasibility(
  location: string,
  sectorIdInput: string,
  margin: number,
  lang: Language,
  planContext?: GramSathiPlanContext | null
): { report: GramSathiFeasibilitySnapshot; capitalSplit: GramSathiCapitalSplit; loan: ReturnType<typeof calculateLoanDetails> } {
  const mappedId = SLUG_TO_GRAM_SECTOR[sectorIdInput] || sectorIdInput;
  const secId = GRAM_KB.sectors[mappedId] ? mappedId : 'dairy';
  const sec = GRAM_KB.sectors[secId];
  const [regKey, reg] = matchRegion(location);
  const locDisplay =
    location.trim() ||
    (lang === 'hi' ? 'आपके गाँव' : lang === 'gu' ? 'તમારા ગામ' : 'your village');

  const loan = calculateLoanDetails({ availableMargin: margin });
  const isMicro = loan.scheme.code === 'MICRO_FINANCE';
  const factor = stableFactor(location, secId);
  const popEst = Math.round((reg.avg_population_5_10km * factor) / 100) * 100;
  const householdsEst =
    planContext?.observedHouseholds && planContext.observedHouseholds > 0
      ? Math.round(planContext.observedHouseholds)
      : Math.round(popEst / 4.8 / 10) * 10;
  const targetBuyersEst =
    Math.round((householdsEst * (['retail', 'dairy', 'snacks', 'agro'].includes(secId) ? 0.28 : 0.14)) / 10) * 10;

  const compEst =
    typeof planContext?.observedCompetitorsCount === 'number'
      ? planContext.observedCompetitorsCount
      : Math.max(2, Math.round(sec.competitor_per_10k * (popEst / 10000)));
  const satLevel: 'low' | 'medium' | 'high' = compEst <= 6 ? 'low' : compEst <= 14 ? 'medium' : 'high';
  const satLabel =
    satLevel === 'low'
      ? { en: 'Low Competition (Good Opportunity)', hi: 'कम मुकाबला (अच्छा अवसर)', gu: 'ઓછી હરીફાઈ (સારી તક)' }[lang]
      : satLevel === 'medium'
      ? { en: 'Moderate Competition', hi: 'मध्यम मुकाबला', gu: 'મધ્યમ હરીફાઈ' }[lang]
      : { en: 'High Competition (Stand out on quality/service)', hi: 'ज्यादा मुकाबला (गुणवत्ता से अलग बनें)', gu: 'વધુ હરીફાઈ (ગુણવત્તાથી અલગ બનો)' }[lang];

  const capitalSplit = buildCapitalSplit(loan.projectCost, sec, loan.quarterlyInstallment);
  const pp = Number(reg.purchasing_power || 1.0);
  const localMonthlyMarket = Math.round(Math.max(capitalSplit.estMonthlyRevenue * 4.5, targetBuyersEst * 320 * pp) / 100) * 100;
  const breakEvenMonths = Number(sec.break_even_months?.[isMicro ? 'micro' : 'term'] || 8);

  const pricingStrategy =
    lang === 'hi'
      ? `इस क्षेत्र की क्रय शक्ति ${pp > 1.05 ? 'सामान्य से थोड़ी अच्छी' : pp < 0.95 ? 'बजट संवेदनशील' : 'संतुलित'} है। शहर से 5% कम दाम से शुरुआत करें और ₹10–₹50 के छोटे पैक दें।`
      : lang === 'gu'
      ? `આ વિસ્તારની ખરીદશક્તિ ${pp > 1.05 ? 'સામાન્ય કરતાં સારી' : pp < 0.95 ? 'બજેટ આધારિત' : 'સંતુલિત'} છે. શહેર કરતાં 5% ઓછા ભાવે શરૂઆત કરો અને ₹10–₹50 ના નાના પેક રાખો.`
      : `Local purchasing power is ${pp > 1.05 ? 'above average' : pp < 0.95 ? 'value-sensitive' : 'balanced'}. Start ~5% below town prices and offer affordable ₹10–₹50 starter packs.`;

  const reachSummary =
    lang === 'hi'
      ? `${locDisplay} के 5–10 किमी दायरे में लगभग ${popEst.toLocaleString('en-IN')} लोग (~${householdsEst.toLocaleString('en-IN')} परिवार) हैं, जिनमें ~${targetBuyersEst.toLocaleString('en-IN')} संभावित नियमित ग्राहक हो सकते हैं।`
      : lang === 'gu'
      ? `${locDisplay} ના 5–10 કિમીમાં આશરે ${popEst.toLocaleString('en-IN')} લોકો (~${householdsEst.toLocaleString('en-IN')} પરિવારો) છે, જેમાંથી ~${targetBuyersEst.toLocaleString('en-IN')} નિયમિત ગ્રાહક બની શકે.`
      : `Within 5–10 km of ${locDisplay}, there are an estimated ${popEst.toLocaleString('en-IN')} people (~${householdsEst.toLocaleString('en-IN')} households), with ~${targetBuyersEst.toLocaleString('en-IN')} potential repeat buyers.`;

  const compSummary =
    lang === 'hi'
      ? `${locDisplay} ब्लॉक में लगभग ${compEst} मिलती-जुलती दुकानें/इकाइयाँ हैं। स्थिति: ${satLabel}।`
      : lang === 'gu'
      ? `${locDisplay} વિસ્તારમાં આશરે ${compEst} જેવી જ દુકાનો/એકમો છે. સ્થિતિ: ${satLabel}.`
      : `Estimated ~${compEst} similar businesses around ${locDisplay}. Status: ${satLabel}.`;

  const valueSummary =
    lang === 'hi'
      ? `अनुमानित स्थानीय बाजार मूल्य: ~${formatINR(localMonthlyMarket)}/माह। सामान्य दरें: ${sec.unit_economics.hi}।`
      : lang === 'gu'
      ? `અંદાજિત સ્થાનિક બજાર મૂલ્ય: ~${formatINR(localMonthlyMarket)}/મહિને. સામાન્ય ભાવ: ${sec.unit_economics.gu}.`
      : `Estimated local monthly market value: ~${formatINR(localMonthlyMarket)}. Typical pricing: ${sec.unit_economics.en}.`;

  const swot =
    lang === 'hi'
      ? {
          strengths: [
            `केवल ${formatINR(loan.effectiveMargin)} बचत से ${formatINR(loan.projectCost)} का प्रोजेक्ट शुरू संभव।`,
            `${loan.scheme.name.hi} (${loan.scheme.annualInterestRate}% ब्याज, 90% लोन)।`,
            `${locDisplay} में स्थानीय भरोसा व कम किराया खर्च।`,
          ],
          weaknesses: [
            'पहले 2–3 महीने नियमित ग्राहक बनाने में समय लगेगा।',
            'अधिक उधारी और लिखित हिसाब न रखने से नकदी कम हो सकती है।',
            'नए उद्यमियों के लिए RSETI का छोटा मुफ्त प्रशिक्षण उपयोगी है।',
          ],
          opportunities: (sec.niches.hi || []).slice(0, 3),
          threats: [reg.seasonal_risk.hi, ...(sec.threats.hi || []).slice(0, 2)],
        }
      : lang === 'gu'
      ? {
          strengths: [
            `માત્ર ${formatINR(loan.effectiveMargin)} બચતથી ${formatINR(loan.projectCost)} નો પ્રોજેક્ટ શક્ય.`,
            `${loan.scheme.name.gu} (${loan.scheme.annualInterestRate}% વ્યાજ, 90% લોન).`,
            `${locDisplay} માં સ્થાનિક વિશ્વાસ અને ઓછો ભાડા ખર્ચ.`,
          ],
          weaknesses: [
            'પહેલા 2–3 મહિના નિયમિત ગ્રાહકો બનાવવામાં સમય લાગશે.',
            'વધારે ઉધારી અને હિસાબ ન રાખવાથી રોકડ અટકી શકે છે.',
            'નવા લોકો માટે RSETI ની મફત તાલીમ ખૂબ ઉપયોગી છે.',
          ],
          opportunities: (sec.niches.gu || []).slice(0, 3),
          threats: [reg.seasonal_risk.gu, ...(sec.threats.gu || []).slice(0, 2)],
        }
      : {
          strengths: [
            `Start a ${formatINR(loan.projectCost)} project with only ${formatINR(loan.effectiveMargin)} own margin.`,
            `${loan.scheme.name.en} (${loan.scheme.annualInterestRate}% p.a., up to 90% loan).`,
            `Local community trust and lower rent overhead in ${locDisplay}.`,
          ],
          weaknesses: [
            'First 2–3 months take patience to build repeat customers.',
            'Excessive informal credit (udhaar) can drain working cash.',
            'First-time owners benefit from a short free RSETI/KVK training.',
          ],
          opportunities: (sec.niches.en || []).slice(0, 3),
          threats: [reg.seasonal_risk.en, ...(sec.threats.en || []).slice(0, 2)],
        };

  const mitigation =
    lang === 'hi'
      ? [
          '10% पूंजी आपातकालीन बचत के रूप में अलग सुरक्षित रखें।',
          'एक ही खरीदार पर निर्भर न रहें — कम से कम 3–4 नियमित बिक्री माध्यम बनाएँ।',
          `पहले ${loan.scheme.moratoriumMonths} महीने (मोरेटोरियम) का उपयोग ग्राहक आधार मजबूत करने में करें।`,
        ]
      : lang === 'gu'
      ? [
          '10% રકમ કટોકટીની બચત તરીકે અલગ સુરક્ષિત રાખો.',
          'એક જ ગ્રાહક પર નિર્ભર ન રહો — ઓછામાં ઓછા 3–4 નિયમિત ખરીદદારો રાખો.',
          `પહેલા ${loan.scheme.moratoriumMonths} મહિના (મોરેટોરિયમ) માં નિયમિત ગ્રાહકો બનાવો.`,
        ]
      : [
          'Keep 10% of project funds untouched as an emergency buffer.',
          'Never depend on a single buyer — keep at least 3–4 regular buyer channels.',
          `Use the ${loan.scheme.moratoriumMonths}-month moratorium to stabilize quality and repeat sales.`,
        ];

  return {
    loan,
    capitalSplit,
    report: {
      location: locDisplay,
      regionKey: regKey,
      sectorId: secId,
      sectorIcon: sec.icon || '🌾',
      sectorName: sec.name[lang],
      expectedNetMarginPct: Number(sec.expected_net_margin_pct || 18),
      breakEvenMonths,
      marketReach: {
        population5to10km: popEst,
        households5to10km: householdsEst,
        targetHouseholds: targetBuyersEst,
        summary: reachSummary,
        channels: reg.channels[lang] || [],
      },
      opportunities: (sec.niches[lang] || []).slice(0, 3),
      swot,
      threats: {
        seasonalRisk: reg.seasonal_risk[lang],
        sectorThreats: (sec.threats[lang] || []).slice(0, 3),
        mitigation,
      },
      competitors: {
        estimatedCount: compEst,
        saturationLevel: satLevel,
        saturationLabel: satLabel,
        summary: compSummary,
      },
      productValue: {
        localMonthlyMarket,
        unitEconomics: sec.unit_economics[lang],
        pricingStrategy,
        summary: valueSummary,
      },
      roadmap: sec.roadmap[lang] || [],
    },
  };
}

function getSuggestedFollowUps(intent: string, lang: Language): [string, string] {
  const bank: Record<string, Record<Language, [string, string]>> = {
    scheme_loan: {
      en: ['What will my quarterly EMI be?', 'What documents do I need to apply?'],
      hi: ['मेरी तिमाही किस्त कितनी होगी?', 'आवेदन के लिए कौन से कागज़ात चाहिए?'],
      gu: ['મારો ત્રિમાસિક હપ્તો કેટલો થશે?', 'અરજી માટે કયા દસ્તાવેજ જોઈએ?'],
    },
    emi_repayment: {
      en: ['How does the moratorium period work?', 'How should I divide my budget safely?'],
      hi: ['मोरेटोरियम छूट अवधि कैसे काम करती है?', 'बजट को सुरक्षित कैसे बाँटें?'],
      gu: ['મોરેટોરિયમ છૂટ કેવી રીતે કામ કરે છે?', 'બજેટને સુરક્ષિત કેવી રીતે વહેંચવું?'],
    },
    problem_diagnosis: {
      en: ['How many customers do I need to break even?', 'What are the biggest local risks?'],
      hi: ['ब्रेक-ईवन के लिए कितने ग्राहक चाहिए?', 'सबसे बड़े स्थानीय जोखिम क्या हैं?'],
      gu: ['બ્રેક-ઈવન માટે કેટલા ગ્રાહકો જોઈએ?', 'સૌથી મોટા સ્થાનિક જોખમો શું છે?'],
    },
    business_idea: {
      en: ['Compare dairy and kirana shop', 'Give me a 5-step roadmap to start'],
      hi: ['डेयरी और किराना की तुलना करें', 'शुरू करने का 5-कदम रोडमैप बताएं'],
      gu: ['ડેરી અને કરિયાણાની સરખામણી કરો', 'શરૂ કરવાનો 5 પગલાંનો રોડમેપ આપો'],
    },
    default: {
      en: ['How much loan can I get for my budget?', 'Give me a 5-step roadmap and risks'],
      hi: ['मेरे बजट पर कितना लोन मिलेगा?', 'शुरू करने का रोडमैप व जोखिम बताएं'],
      gu: ['મારા બજેટ પર કેટલી લોન મળશે?', 'રોડમેપ અને જોખમો જણાવો'],
    },
  };
  return (bank[intent] || bank.default)[lang];
}

function suggestIdeasForBudget(projectCost: number, lang: Language): string {
  const order =
    projectCost <= 140000
      ? ['snacks', 'textiles', 'beauty', 'digital', 'dairy']
      : projectCost <= 1000000
      ? ['dairy', 'agro', 'retail', 'food', 'poultry']
      : ['dairy', 'agro', 'poultry', 'water', 'welding'];
  return order
    .slice(0, 3)
    .map((id) => GRAM_KB.sectors[id]?.name?.[lang] || id)
    .join(', ');
}

function detectAllIntents(query: string, sectors: string[]): string[] {
  const t = normalizeDigits(query || '').toLowerCase();
  const found: string[] = [];

  if (/(miss|missed|late payment|cannot pay|skip|penalty|default|चूक|न भर|लेट|ચૂકી|ન ભરાય|દંડ)/.test(t) && /(emi|installment|किस्त|હપ્તો)/.test(t)) {
    return ['offline_qa_missed_emi'];
  }
  if (REAL_WORLD_PROBLEMS.some((p) => p.kws.some((k) => t.includes(k)))) found.push('problem_diagnosis');
  if (/(\b1\.4\b|\b140000\b|1,40,000|14,000|\b14000\b|boundary|सीमा|સીમા)/.test(t)) found.push('scheme_boundary');
  if (/(difference|compare|vs|better|अंतर|तुलना|તફાવત|સરખામણી)/.test(t)) {
    if (/(micro|term|scheme|loan|योजना|લોન|યોજના|लोन)/.test(t)) found.push('scheme_comparison');
    else if (sectors.length >= 2) found.push('business_comparison');
  }
  if (/(moratorium|grace|holiday|मोरेटोरियम|छूट अवधि|મોરેટોરિયમ|છૂટ)/.test(t)) found.push('moratorium');
  if (/(emi|installment|repay|quarterly|schedule|किस्त|तिमाही|હપ્તો|ત્રિમાસિક|ચૂકવ)/.test(t)) found.push('emi_repayment');
  if (/(document|paper|apply|aadhaar|aadhar|pan|sca|dic|bank|कागज|कागज़|दस्तावेज|आवेदन|દસ્તાવેજ|અરજી|બેંક)/.test(t)) found.push('documents');
  if (/(training|learn|course|skill|rseti|kvk|प्रशिक्षण|सीखना|कोर्स|તાલીમ|શીખવું|કોર્સ)/.test(t)) found.push('training');
  if (/(reduce|lower cost|low investment|cheap start|कम कर|खर्च कम|ઘટાડ|ઓછો ખર્ચ)/.test(t)) found.push('reduce_investment');
  if (/(budget split|allocate|allocation|working capital|कार्यशील पूंजी|बजट विभाजन|કાર્યશીલ મૂડી|બજેટ વહેંચ)/.test(t)) found.push('budget_split');
  if (/(how many customer|break.?even|breakeven|कितने ग्राहक|ब्रेक.?ईवन|કેટલા ગ્રાહક|બ્રેક.?ઈવન)/.test(t)) found.push('how_many_customers');
  if (/(profit|earn|income|margin|मुनाफा|कमाई|आय|નફો|કમાણી|આવક)/.test(t)) found.push('profit_margin');
  if (/(swot|strength|weakness|ताकत|कमजोरी|તાકાત|નબળાઈ)/.test(t)) found.push('swot');
  if (/(risk|threat|danger|season|single buyer|जोखिम|खतरा|नुकसान|જોખમ|ભય)/.test(t)) found.push('threats_risks');
  if (/(competitor|competition|other shop|density|प्रतिस्पर्धा|मुकाबला|હરીફાઈ|સ્પર્ધા)/.test(t)) found.push('competitors');
  if (/(price|pricing|charge|market value|कीमत|दाम|भाव|रेट|કિંમત|ભાવ)/.test(t)) found.push('pricing');
  if (/(market reach|radius|nearby village|channel|ग्राहक|बाजार|आसपास|નજીકના ગામ|બજાર)/.test(t)) found.push('market_reach');
  if (/(roadmap|step|guide|how to start|kaise shuru|रोडमैप|कैसे शुरू|કદમ|રોડમેપ|કેવી રીતે શરૂ)/.test(t)) found.push('roadmap');
  if (/(why.*recommend|why.*best|क्यों सुझा|કેમ સૂચવ)/.test(t)) found.push('why_recommended');
  if (/(idea|suggest|which business|best business|konsa|kya karu|shu karu|आइडिया|कौन सा|सुझाव|આઈડિયા|કયો ધંધો|સૂચન)/.test(t)) found.push('business_idea');
  if (/(loan|scheme|eligible|eligibility|interest|how much|borrow|लोन|ऋण|योजना|ब्याज|कितना|લોન|યોજના|વ્યાજ|કેટલી)/.test(t)) found.push('loan_calculation');
  if (/(report|feasibility|full plan|complete|रिपोर्ट|विश्लेषण|રિપોર્ટ|વિશ્લેષણ)/.test(t)) found.push('feasibility_full');
  if (/^(hi|hello|hey|namaste|namaskar|kem cho|good morning|good evening|नमस्ते|नमस्कार|નમસ્તે|કેમ છો)/.test(t.trim()) && t.trim().length < 28) {
    found.push('greeting');
  }
  return [...new Set(found)];
}

export function generateGramSathiReply(
  query: string,
  uiLanguage: Language = 'en',
  history: GramSathiHistoryMessage[] = [],
  planContext?: GramSathiPlanContext | null
): GramSathiReply {
  const cleanQuery = String(query || '').trim();
  const lang = detectLanguage(cleanQuery, uiLanguage);
  const qSectors = extractSectors(cleanQuery);
  const qLoc = extractLocation(cleanQuery);
  const qMargin = extractMarginAmount(cleanQuery);

  // Recover budget from recent user history if not in current query
  let histMargin: number | null = null;
  if (qMargin === null && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === 'user') {
        const m = extractMarginAmount(history[i].content);
        if (m !== null) {
          histMargin = m;
          break;
        }
      }
    }
  }

  const marginSource: GramSathiUnderstanding['marginSource'] =
    qMargin !== null
      ? 'message'
      : histMargin !== null
      ? 'history'
      : planContext?.availableMargin && planContext.availableMargin > 0
      ? 'plan'
      : 'default';

  const effectiveMargin =
    qMargin ?? histMargin ?? (planContext?.availableMargin && planContext.availableMargin > 0 ? planContext.availableMargin : 100000);

  const sectorInput =
    qSectors[0] ||
    (planContext?.businessType ? SLUG_TO_GRAM_SECTOR[planContext.businessType] || planContext.businessType : '') ||
    'dairy';
  const comparedSectorId = qSectors.length >= 2 ? qSectors[1] : null;
  const location = qLoc || String(planContext?.locationName || '').trim() || '';

  const { report, capitalSplit, loan } = buildGramSathiFeasibility(location, sectorInput, effectiveMargin, lang, planContext);
  const detectedIntents = detectAllIntents(cleanQuery, qSectors);

  let primaryIntent = detectedIntents[0] || (qMargin !== null || qSectors.length > 0 ? 'feasibility_full' : 'clarify');
  const problemMatch = REAL_WORLD_PROBLEMS.find((p) => p.kws.some((k) => cleanQuery.toLowerCase().includes(k)));

  // Live feasibility calculation if user has numbers in planContext
  const liveFeas =
    typeof planContext?.dailyCustomers === 'number' &&
    typeof planContext?.sellingPrice === 'number' &&
    typeof planContext?.productCost === 'number'
      ? calculateFeasibility({
          dailyCustomers: planContext.dailyCustomers,
          sellingPrice: planContext.sellingPrice,
          productCost: planContext.productCost,
          rent: Number(planContext.rent || 0),
          electricity: Number(planContext.electricity || 0),
          transport: Number(planContext.transport || 0),
          employees: Number(planContext.employees || 0),
          otherExpenses: Number(planContext.otherExpenses || 0),
        })
      : null;

  const schemeName = loan.scheme.name[lang];
  const boundaryNote = loan.boundaryNotes.length > 0 ? `\n• ${loan.boundaryNotes[0][lang]}` : '';

  const renderSection = (intentKey: string): string => {
    switch (intentKey) {
      case 'greeting':
        return lang === 'gu'
          ? `નમસ્તે! હું ગ્રામસાથી AI છું — તમારા ગામના વ્યવસાય અને લોન માટે તમારી મિત્ર. મને તમારી સમસ્યા, ગામનું નામ, બચત અથવા ધંધાનો વિચાર જણાવો. હું પહેલા તમારી વાત સમજીને સરળ જવાબ આપીશ.`
          : lang === 'hi'
          ? `नमस्ते! मैं ग्रामसाथी AI हूँ — आपके गाँव के व्यवसाय और लोन की भरोसेमंद साथी। मुझे अपनी समस्या, गाँव का नाम, बचत या व्यापार का विचार बताएं — मैं पहले आपकी स्थिति समझकर सटीक जवाब दूँगी।`
          : `Namaste! I am GramSathi AI, your village business and loan guide. Tell me your exact question or problem, your village, your savings, or your business idea — I will understand your need first and give a clear, practical answer.`;

      case 'problem_diagnosis':
        return problemMatch
          ? problemMatch.reply({ sectorName: report.sectorName, location: report.location, margin: effectiveMargin, lang })
          : renderSection('threats_risks');

      case 'scheme_comparison':
        return lang === 'gu'
          ? `માઈક્રો ફાઈનાન્સ vs ટર્મ લોન સરખામણી:\n• માઈક્રો ફાઈનાન્સ (₹1.40 લાખ સુધી): લોન 90% (મહત્તમ ₹1.25 લાખ) | વ્યાજ 6.5% | મુદત 3 વર્ષ | મોરેટોરિયમ 3 મહિના.\n• ટર્મ લોન (₹1.40 લાખ – ₹50 લાખ): લોન 90% (મહત્તમ ₹45 લાખ) | વ્યાજ 8% | મુદત 7 વર્ષ | મોરેટોરિયમ 6 મહિના.\n• તમારા ${formatINR(effectiveMargin)} માટે યોગ્ય: ${schemeName}.`
          : lang === 'hi'
          ? `माइक्रो फाइनेंस बनाम टर्म लोन तुलना:\n• माइक्रो फाइनेंस (₹1.40 लाख तक): 90% लोन (अधिकतम ₹1.25 लाख) | ब्याज 6.5% | अवधि 3 वर्ष | मोरेटोरियम 3 महीने।\n• टर्म लोन (₹1.40 लाख – ₹50 लाख): 90% लोन (अधिकतम ₹45 लाख) | ब्याज 8% | अवधि 7 वर्ष | मोरेटोरियम 6 महीने।\n• आपके ${formatINR(effectiveMargin)} योगदान पर लागू: ${schemeName}।`
          : `Micro Finance vs Term Loan Comparison:\n• Micro Finance (up to ₹1.40 lakh project): up to 90% loan (max ₹1.25 lakh) | 6.5% p.a. | 3 years | 3-month moratorium.\n• Term Loan (₹1.40 lakh – ₹50 lakh project): up to 90% loan (max ₹45 lakh) | 8% p.a. | 7 years | 6-month moratorium.\n• For your ${formatINR(effectiveMargin)} margin: ${schemeName}.`;

      case 'scheme_boundary':
        return lang === 'gu'
          ? `₹1.40 લાખ સીમા નિયમ:\n• ₹14,000 માર્જિનથી ₹1,40,000 પ્રોજેક્ટ બને છે.\n• માઈક્રો ફાઈનાન્સ: 6.5% વ્યાજ, 3 વર્ષ, પણ મહત્તમ લોન ₹1,25,000 હોવાથી તમારું યોગદાન ₹15,000 થાય.\n• ટર્મ લોન: 8% વ્યાજ, 7 વર્ષ, 90% મુજબ ₹1,26,000 લોન અને ઓછો હપ્તો.`
          : lang === 'hi'
          ? `₹1.40 लाख सीमा नियम:\n• ₹14,000 मार्जिन से ₹1,40,000 का प्रोजेक्ट बनता है।\n• माइक्रो फाइनेंस: 6.5% ब्याज, 3 वर्ष, पर अधिकतम लोन ₹1,25,000 है (इसलिए ₹15,000 अपना योगदान)।\n• टर्म लोन: 8% ब्याज, 7 वर्ष, पूरा ₹1,26,000 लोन और लंबी अवधि से कम किस्त।`
          : `At the exact ₹1,40,000 boundary (₹14,000 margin at 10%):\n• Micro Finance: 6.5% p.a., 3 yrs, loan capped at ₹1,25,000 (so you put ₹15,000 own margin).\n• Term Loan: 8% p.a., 7 yrs, full 90% loan of ₹1,26,000 with smaller quarterly installments.`;

      case 'business_comparison': {
        const s1 = GRAM_KB.sectors[report.sectorId];
        const s2 = GRAM_KB.sectors[comparedSectorId || 'retail'];
        return lang === 'gu'
          ? `${s1.name.gu} vs ${s2.name.gu} (${formatINR(loan.projectCost)} બજેટ):\n• ${s1.name.gu}: અંદાજિત ચોખ્ખો નફો ${s1.expected_net_margin_pct}% | સ્થિર થવાનો સમય ~${s1.break_even_months.micro}–${s1.break_even_months.term} મહિના.\n• ${s2.name.gu}: અંદાજિત ચોખ્ખો નફો ${s2.expected_net_margin_pct}% | સ્થિર થવાનો સમય ~${s2.break_even_months.micro}–${s2.break_even_months.term} મહિના.\n• સલાહ: તમારા ગામમાં જેની દુકાનો ઓછી હોય અને તમારો અનુભવ હોય તે પસંદ કરો.`
          : lang === 'hi'
          ? `${s1.name.hi} बनाम ${s2.name.hi} (${formatINR(loan.projectCost)} बजट):\n• ${s1.name.hi}: अनुमानित शुद्ध मुनाफा ${s1.expected_net_margin_pct}% | ब्रेक-ईवन ~${s1.break_even_months.micro}–${s1.break_even_months.term} महीने।\n• ${s2.name.hi}: अनुमानित शुद्ध मुनाफा ${s2.expected_net_margin_pct}% | ब्रेक-ईवन ~${s2.break_even_months.micro}–${s2.break_even_months.term} महीने।\n• सलाह: अपने गाँव में कम प्रतिस्पर्धा और अनुभव के आधार पर चुनें।`
          : `${s1.name.en} vs ${s2.name.en} (${formatINR(loan.projectCost)} project):\n• ${s1.name.en}: typical net margin ${s1.expected_net_margin_pct}% | break-even ~${s1.break_even_months.micro}–${s1.break_even_months.term} months.\n• ${s2.name.en}: typical net margin ${s2.expected_net_margin_pct}% | break-even ~${s2.break_even_months.micro}–${s2.break_even_months.term} months.\n• Tip: Choose the one with lower local competition and closer match to your daily skills.`;
      }

      case 'loan_calculation':
        return lang === 'gu'
          ? `${formatINR(effectiveMargin)} માર્જિન માટે લોન ગણતરી:\n• કુલ પ્રોજેક્ટ ખર્ચ: ${formatINR(loan.projectCost)}\n• તમારું યોગદાન: ${formatINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• સંભવિત લોન: ${formatINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• યોગ્ય યોજના: ${schemeName} (${loan.scheme.annualInterestRate}%, ${loan.scheme.tenureYears} વર્ષ, ${loan.scheme.moratoriumMonths} મહિના છૂટ)\n• અંદાજિત ત્રિમાસિક હપ્તો: ${formatINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} હપ્તા) | કુલ ચુકવણી: ${formatINR(loan.totalRepayment)}${boundaryNote}`
          : lang === 'hi'
          ? `${formatINR(effectiveMargin)} योगदान पर सटीक लोन गणना:\n• कुल परियोजना लागत: ${formatINR(loan.projectCost)}\n• आपका योगदान: ${formatINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• संभावित लोन: ${formatINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• लागू योजना: ${schemeName} (${loan.scheme.annualInterestRate}% वार्षिक, ${loan.scheme.tenureYears} वर्ष, ${loan.scheme.moratoriumMonths} माह छूट)\n• अनुमानित तिमाही किस्त: ${formatINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} किस्तें) | कुल भुगतान: ${formatINR(loan.totalRepayment)}${boundaryNote}`
          : `Loan Breakdown for ${formatINR(effectiveMargin)} Margin:\n• Total Project Cost: ${formatINR(loan.projectCost)}\n• Your Contribution: ${formatINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• Potential Loan: ${formatINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• Eligible Scheme: ${schemeName} (${loan.scheme.annualInterestRate}% p.a., ${loan.scheme.tenureYears} yrs, ${loan.scheme.moratoriumMonths}-mo moratorium)\n• Est. Quarterly EMI: ${formatINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} quarters) | Total Repayment: ${formatINR(loan.totalRepayment)}${boundaryNote}`;

      case 'emi_repayment':
        return lang === 'gu'
          ? `${schemeName} ત્રિમાસિક હપ્તા વિગત (${formatINR(loan.potentialLoan)} લોન):\n• મોરેટોરિયમ: પહેલા ${loan.scheme.moratoriumMonths} મહિના (અંદાજિત વ્યાજ: ${formatINR(loan.moratoriumInterestEstimate)}).\n• નિયમિત હપ્તો: ${formatINR(loan.quarterlyInstallment)} દર 3 મહિને (મહિને આશરે ${formatINR(capitalSplit.monthlyEmiEquivalent)} અલગ રાખો).\n• કુલ ${loan.repaymentQuarters} હપ્તા | કુલ ચુકવણી: ${formatINR(loan.totalRepayment)}.`
          : lang === 'hi'
          ? `${schemeName} तिमाही किस्त विवरण (${formatINR(loan.potentialLoan)} लोन):\n• मोरेटोरियम: पहले ${loan.scheme.moratoriumMonths} महीने (अनुमानित ब्याज: ${formatINR(loan.moratoriumInterestEstimate)})।\n• नियमित किस्त: ${formatINR(loan.quarterlyInstallment)} प्रति तिमाही (हर महीने लगभग ${formatINR(capitalSplit.monthlyEmiEquivalent)} अलग रखें)।\n• कुल ${loan.repaymentQuarters} किस्तें | कुल भुगतान: ${formatINR(loan.totalRepayment)}।`
          : `${schemeName} Repayment Schedule (${formatINR(loan.potentialLoan)} loan):\n• Moratorium: first ${loan.scheme.moratoriumMonths} months (est. interest: ${formatINR(loan.moratoriumInterestEstimate)}).\n• Regular EMI: ${formatINR(loan.quarterlyInstallment)} every 3 months (save ~${formatINR(capitalSplit.monthlyEmiEquivalent)}/month).\n• Total: ${loan.repaymentQuarters} installments | Total Repayment: ${formatINR(loan.totalRepayment)}.`;

      case 'moratorium':
        return lang === 'gu'
          ? `મોરેટોરિયમ એટલે શરૂઆતનો રાહતનો સમય જેથી ધંધો ચાલી શકે:\n• ${schemeName} માં ${loan.scheme.moratoriumMonths} મહિનાની છૂટ મળે છે.\n• આ સમયમાં ફક્ત આશરે ${formatINR(loan.moratoriumInterestEstimate)} વ્યાજ બને છે (વ્યાજ માફ થતું નથી — બેંકમાં ચકાસો).\n• ત્યારબાદ ${formatINR(loan.quarterlyInstallment)} નો નિયમિત ત્રિમાસિક હપ્તો શરૂ થાય છે.`
          : lang === 'hi'
          ? `मोरेटोरियम यानी शुरुआती राहत समय ताकि आपका नया काम चल पड़े:\n• ${schemeName} में ${loan.scheme.moratoriumMonths} महीने की छूट मिलती है।\n• इस अवधि में लगभग ${formatINR(loan.moratoriumInterestEstimate)} ब्याज बनता है (ब्याज माफ नहीं होता — बैंक में नियम जाँचें)।\n• इसके बाद ${formatINR(loan.quarterlyInstallment)} की तिमाही किस्त शुरू होती है।`
          : `A moratorium is a starting breathing period so your business can generate sales before full EMIs begin:\n• Under ${schemeName}, you get ${loan.scheme.moratoriumMonths} months.\n• During this phase, approx. ${formatINR(loan.moratoriumInterestEstimate)} interest accrues (interest is not waived — verify with your lending bank/agency).\n• Full quarterly EMIs of ${formatINR(loan.quarterlyInstallment)} start right after.`;

      case 'documents':
        return lang === 'gu'
          ? `${schemeName} માટે અરજી કરવાના જરૂરી દસ્તાવેજો (SCA / DIC / બેંક):\n1. આધાર કાર્ડ અને ચૂંટણી કાર્ડ અથવા પાન કાર્ડ.\n2. રહેઠાણ અને ગ્રામ પંચાયતનો પુરાવો.\n3. આવક અને જાતિનો દાખલો (લાગુ પડતું હોય તો).\n4. બેંક પાસબુકની નકલ (તમારી ${formatINR(effectiveMargin)} બચત દર્શાવતી).\n5. 2 પાસપોર્ટ ફોટા અને પ્રોજેક્ટ રિપોર્ટ (તમે આ એપમાંથી PDF ડાઉનલોડ કરી શકો છો!).`
          : lang === 'hi'
          ? `${schemeName} में आवेदन हेतु जरूरी कागजात (SCA / DIC / बैंक):\n1. आधार कार्ड व वोटर आईडी/पैन कार्ड।\n2. निवास और ग्राम पंचायत प्रमाण पत्र।\n3. आय और जाति प्रमाण पत्र (यदि लागू हो)।\n4. बैंक पासबुक कॉपी (जिसमें ${formatINR(effectiveMargin)} बचत दिखे)।\n5. 2 पासपोर्ट फोटो व प्रोजेक्ट रिपोर्ट (आप इस ऐप से PDF डाउनलोड कर सकते हैं!)।`
          : `Documents usually required for ${schemeName} via your State Channelizing Agency (SCA / DIC) or bank:\n1. Aadhaar card + Voter ID or PAN.\n2. Residence and Gram Panchayat proof.\n3. Income / category certificate (if applicable).\n4. Bank passbook copy showing your ${formatINR(effectiveMargin)} margin.\n5. Two passport photos + simple project report (export PDF from the Reports page!).`;

      case 'training':
        return lang === 'gu'
          ? `પૈસા રોકતા પહેલા તમે જિલ્લાના RSETI (ગ્રામીણ સ્વરોજગાર તાલીમ સંસ્થાન) અથવા કૃષિ વિજ્ઞાન કેન્દ્ર (KVK) માંથી 6 થી 30 દિવસની મફત તાલીમ લઈ શકો છો — જ્યાં ધંધાની રીત, હિસાબ અને સરકારી લોન અરજીમાં પણ મદદ મળે છે.`
          : lang === 'hi'
          ? `पूंजी लगाने से पहले अपने जिले के RSETI (ग्रामीण स्वरोजगार प्रशिक्षण संस्थान) या कृषि विज्ञान केंद्र (KVK) से 6–30 दिन का बिल्कुल मुफ्त प्रशिक्षण लें। वहाँ व्यावहारिक कौशल, हिसाब-किताब और लोन आवेदन में सहायता मिलती है।`
          : `Before investing your savings, join a FREE 6–30 day practical course at your district RSETI (Rural Self Employment Training Institute) or Krishi Vigyan Kendra (KVK). They teach trade skills, bookkeeping, and help with concessional loan applications.`;

      case 'budget_split':
        return lang === 'gu'
          ? `${formatINR(loan.projectCost)} બજેટની સુરક્ષિત વહેંચણી:\n• મશીન / સાધનો (45%): ${formatINR(capitalSplit.fixedAssets)}\n• કાર્યશીલ મૂડી / કાચો માલ (35%): ${formatINR(capitalSplit.workingCapital)}\n• કટોકટીની બચત (10%): ${formatINR(capitalSplit.emergencyReserve)}\n• લાયસન્સ / ટ્રાન્સપોર્ટ (10%): ${formatINR(capitalSplit.setupLicense)}\n• અંદાજિત માસિક ખર્ચ: ${formatINR(capitalSplit.estMonthlyOpCost)}`
          : lang === 'hi'
          ? `${formatINR(loan.projectCost)} बजट का सुरक्षित विभाजन:\n• मशीन / सेटअप (45%): ${formatINR(capitalSplit.fixedAssets)}\n• कार्यशील पूंजी / कच्चा माल (35%): ${formatINR(capitalSplit.workingCapital)}\n• आपातकालीन बचत (10%): ${formatINR(capitalSplit.emergencyReserve)}\n• लाइसेंस व ढुलाई (10%): ${formatINR(capitalSplit.setupLicense)}\n• अनुमानित मासिक संचालन खर्च: ${formatINR(capitalSplit.estMonthlyOpCost)}`
          : `Safe Budget Split for ${formatINR(loan.projectCost)}:\n• Setup & Equipment (45%): ${formatINR(capitalSplit.fixedAssets)}\n• Working Capital & Stock (35%): ${formatINR(capitalSplit.workingCapital)}\n• Emergency Cash Buffer (10%): ${formatINR(capitalSplit.emergencyReserve)}\n• Licences & Transport (10%): ${formatINR(capitalSplit.setupLicense)}\n• Est. Monthly Running Cost: ${formatINR(capitalSplit.estMonthlyOpCost)}`;

      case 'reduce_investment':
        return lang === 'gu'
          ? `${report.sectorName} નો શરૂઆતી ખર્ચ ઘટાડવાના 4 ઉપાય:\n• ઘરેથી અથવા નાની ભાડાની જગ્યાએથી શરૂ કરો.\n• નવી મોંઘી મશીન પહેલા વપરાયેલી સારી મશીન અથવા ભાડાના સાધનો તપાસો.\n• પહેલા 30 દિવસ માટે માત્ર ઝડપથી વેચાતો મુખ્ય માલ જ રાખો.\n• તમારું 30–35% બજેટ કાર્યશીલ મૂડી અને કટોકટી માટે બચાવી રાખો.`
          : lang === 'hi'
          ? `${report.sectorName} की शुरुआती लागत कम करने के 4 तरीके:\n• घर से या छोटे किराए के कमरे से शुरुआत करें।\n• महँगी नई मशीन की जगह जाँची हुई सेकंड-हैंड या किराए की मशीन देखें।\n• पहले महीने सिर्फ तेज़ी से बिकने वाला ज़रूरी स्टॉक ही खरीदें।\n• 30–35% पूंजी कार्यशील खर्च व आपातकालीन बचत में बचाएँ।`
          : `4 ways to cut startup cost for ${report.sectorName}:\n• Start lean from home or a low-rent room instead of a big shopfront.\n• Compare inspected second-hand or rented tools before buying new equipment.\n• Stock only fast-moving core items for your first 30 days.\n• Keep 30–35% safely aside for working capital and emergencies.`;

      case 'how_many_customers':
      case 'profit_margin': {
        if (liveFeas) {
          return lang === 'gu'
            ? `તમારા આંકડા મુજબ (${planContext?.dailyCustomers} ગ્રાહક/દિવસ, ₹${planContext?.sellingPrice} ભાવ):\n• માસિક વેચાણ: ${formatINR(liveFeas.normal.monthlyRevenue)} | ખર્ચ: ${formatINR(liveFeas.normal.monthlyTotalExpenses)}\n• અંદાજિત માસિક નફો: ${formatINR(liveFeas.normal.monthlyOperatingProfit)}\n• બ્રેક-ઈવન માટે રોજના ગ્રાહકો: ${liveFeas.breakEvenCustomersPerDay ?? 'અશક્ય (ભાવ વધારો)'}`
            : lang === 'hi'
            ? `आपके दर्ज आँकड़ों अनुसार (${planContext?.dailyCustomers} ग्राहक/दिन, ₹${planContext?.sellingPrice} भाव):\n• मासिक बिक्री: ${formatINR(liveFeas.normal.monthlyRevenue)} | खर्च: ${formatINR(liveFeas.normal.monthlyTotalExpenses)}\n• अनुमानित मासिक लाभ: ${formatINR(liveFeas.normal.monthlyOperatingProfit)}\n• ब्रेक-ईवन के लिए रोज़ ग्राहक: ${liveFeas.breakEvenCustomersPerDay ?? 'संभव नहीं (दाम/लागत जाँचें)'}`
            : `Based on your entered numbers (${planContext?.dailyCustomers} customers/day at ₹${planContext?.sellingPrice}):\n• Monthly Sales: ${formatINR(liveFeas.normal.monthlyRevenue)} | Expenses: ${formatINR(liveFeas.normal.monthlyTotalExpenses)}\n• Est. Monthly Profit: ${formatINR(liveFeas.normal.monthlyOperatingProfit)}\n• Break-even Customers/Day: ${liveFeas.breakEvenCustomersPerDay ?? 'Unreachable — adjust price/cost'}`;
        }
        return lang === 'gu'
          ? `${report.sectorName} (${formatINR(loan.projectCost)}) નફો અને બ્રેક-ઈવન અંદાજ:\n• અંદાજિત માસિક વેચાણ: ${formatINR(capitalSplit.estMonthlyRevenue)}\n• હપ્તા પહેલાનો અંદાજિત નફો (~${report.expectedNetMarginPct}%): ${formatINR(capitalSplit.estMonthlyProfitBeforeEmi)}/મહિને\n• માસિક હપ્તા અનામત (${formatINR(capitalSplit.monthlyEmiEquivalent)}) પછી બચત: ${formatINR(capitalSplit.estMonthlySurplusAfterEmi)}/મહિને\n• સ્થિર થવાનો સમય: ~${report.breakEvenMonths} મહિના.`
          : lang === 'hi'
          ? `${report.sectorName} (${formatINR(loan.projectCost)}) लाभ व ब्रेक-ईवन अनुमान:\n• अनुमानित मासिक बिक्री: ${formatINR(capitalSplit.estMonthlyRevenue)}\n• किस्त से पहले अनुमानित लाभ (~${report.expectedNetMarginPct}%): ${formatINR(capitalSplit.estMonthlyProfitBeforeEmi)}/माह\n• मासिक किस्त बचत (${formatINR(capitalSplit.monthlyEmiEquivalent)}) के बाद: ${formatINR(capitalSplit.estMonthlySurplusAfterEmi)}/माह\n• ब्रेक-ईवन समय: ~${report.breakEvenMonths} महीने।`
          : `${report.sectorName} (${formatINR(loan.projectCost)}) Profit & Break-Even Estimate:\n• Est. Monthly Sales: ${formatINR(capitalSplit.estMonthlyRevenue)}\n• Profit before EMI (~${report.expectedNetMarginPct}%): ${formatINR(capitalSplit.estMonthlyProfitBeforeEmi)}/mo\n• After monthly EMI reserve (${formatINR(capitalSplit.monthlyEmiEquivalent)}): ~${formatINR(capitalSplit.estMonthlySurplusAfterEmi)}/mo surplus\n• Typical Break-even: ~${report.breakEvenMonths} months.`;
      }

      case 'swot':
        return lang === 'gu'
          ? `${report.location} માં ${report.sectorName} SWOT:\n• તાકાત: ${report.swot.strengths[0]}\n• નબળાઈ: ${report.swot.weaknesses[0]}\n• તક: ${report.swot.opportunities[0]}\n• જોખમ: ${report.swot.threats[0]}`
          : lang === 'hi'
          ? `${report.location} में ${report.sectorName} SWOT:\n• ताकत: ${report.swot.strengths[0]}\n• कमजोरी: ${report.swot.weaknesses[0]}\n• अवसर: ${report.swot.opportunities[0]}\n• खतरा: ${report.swot.threats[0]}`
          : `SWOT for ${report.sectorName} in ${report.location}:\n• Strength: ${report.swot.strengths[0]}\n• Weakness: ${report.swot.weaknesses[0]}\n• Opportunity: ${report.swot.opportunities[0]}\n• Threat: ${report.swot.threats[0]}`;

      case 'threats_risks':
        return lang === 'gu'
          ? `${report.sectorName} ના મુખ્ય જોખમો:\n1. ${report.threats.seasonalRisk}\n2. ${report.threats.sectorThreats[0] || ''}\nઉપાય:\n• ${report.threats.mitigation[0]}\n• ${report.threats.mitigation[1]}`
          : lang === 'hi'
          ? `${report.sectorName} के मुख्य जोखिम:\n1. ${report.threats.seasonalRisk}\n2. ${report.threats.sectorThreats[0] || ''}\nबचाव:\n• ${report.threats.mitigation[0]}\n• ${report.threats.mitigation[1]}`
          : `Key Risks for ${report.sectorName}:\n1. ${report.threats.seasonalRisk}\n2. ${report.threats.sectorThreats[0] || ''}\nHow to stay safe:\n• ${report.threats.mitigation[0]}\n• ${report.threats.mitigation[1]}`;

      case 'competitors':
        return `${report.competitors.summary}`;

      case 'pricing':
        return `${report.productValue.summary}\n• ${report.productValue.pricingStrategy}`;

      case 'market_reach':
        return `${report.marketReach.summary}\n• ${report.marketReach.channels.slice(0, 3).join(', ')}`;

      case 'roadmap':
        return (
          (lang === 'gu'
            ? `${report.sectorName} શરૂ કરવાનો 5 પગલાંનો રોડમેપ:\n`
            : lang === 'hi'
            ? `${report.sectorName} शुरू करने का 5-कदम रोडमैप:\n`
            : `5-Step Roadmap to start ${report.sectorName}:\n`) +
          report.roadmap.map((step, i) => `${i + 1}. ${step}`).join('\n')
        );

      case 'business_idea':
      case 'why_recommended': {
        const topIdeas = suggestIdeasForBudget(loan.projectCost, lang);
        return lang === 'gu'
          ? `${formatINR(effectiveMargin)} બચત → ${formatINR(loan.projectCost)} પ્રોજેક્ટ (${formatINR(loan.potentialLoan)} લોન, ${schemeName}).\n• તમારા બજેટ માટે શ્રેષ્ઠ 3 વિચારો: ${topIdeas}.\n• ${report.sectorName} કેમ યોગ્ય છે: અંદાજિત ચોખ્ખો નફો ~${report.expectedNetMarginPct}% અને ખાસ તક — ${report.opportunities[0]}.`
          : lang === 'hi'
          ? `${formatINR(effectiveMargin)} बचत → ${formatINR(loan.projectCost)} प्रोजेक्ट (${formatINR(loan.potentialLoan)} लोन, ${schemeName})।\n• आपके बजट में 3 अच्छे विकल्प: ${topIdeas}।\n• ${report.sectorName} क्यों उपयुक्त है: अनुमानित शुद्ध लाभ ~${report.expectedNetMarginPct}% और मुख्य अवसर — ${report.opportunities[0]}।`
          : `${formatINR(effectiveMargin)} savings → ${formatINR(loan.projectCost)} project (${formatINR(loan.potentialLoan)} loan under ${schemeName}).\n• Top 3 ideas for this budget: ${topIdeas}.\n• Why ${report.sectorName} fits: ~${report.expectedNetMarginPct}% typical net margin & strong niche — ${report.opportunities[0]}.`;
      }

      case 'feasibility_full':
        return `${renderSection('loan_calculation')}\n\n• ${report.marketReach.summary}\n• ${report.competitors.summary}\n• ${lang === 'gu' ? 'ખાસ તક' : lang === 'hi' ? 'मुख्य अवसर' : 'Top Opportunity'}: ${report.opportunities[0]}\n• ${lang === 'gu' ? 'પહેલું પગલું' : lang === 'hi' ? 'पहला कदम' : 'First Step'}: ${report.roadmap[0]}`;

      default:
        return lang === 'gu'
          ? `હું તમારો પ્રશ્ન સમજવાનો પ્રયત્ન કરી રહી છું! વધારે સચોટ મદદ માટે મને જણાવો:\n1. તમે કયા ગામ/જિલ્લામાં વ્યવસાય શરૂ કરવા માંગો છો?\n2. તમારી પાસે અંદાજે કેટલી બચત (માર્જિન) છે?\n3. તમારે લોન/હપ્તો, ધંધાનો આઈડિયા, ભાવ, કે કોઈ ખાસ સમસ્યા (જેમ કે વેચાણ ઓછું / ઉધારી) વિશે જાણવું છે?`
          : lang === 'hi'
          ? `मैं आपकी समस्या ठीक से समझना चाहती हूँ! बेहतर व सटीक सलाह के लिए बस यह बता दें:\n1. आप किस गाँव/जिले में काम करना चाहते हैं?\n2. आपके पास कितनी अपनी बचत (मार्जिन) है?\n3. क्या आप लोन/किस्त, नए व्यापार का आइडिया, दाम, या किसी समस्या (जैसे कम बिक्री/उधारी) का हल जानना चाहते हैं?`
          : `I want to understand your exact situation before advising! Could you share:\n1. Which village or district are you planning in?\n2. Roughly how much own savings (margin) do you have?\n3. Are you looking for loan/EMI math, business ideas, pricing, or help with a specific problem (like low sales or credit/udhaar)?`;
    }
  };

  const qaHit = matchOfflineQA(cleanQuery, lang);
  let reply = '';
  const actionableIntents = detectedIntents.filter((i) => i !== 'greeting');
  if (actionableIntents.length >= 2) {
    primaryIntent = 'multi_intent';
    reply = actionableIntents.slice(0, 3).map((i) => renderSection(i)).join('\n\n');
  } else if (primaryIntent === 'offline_qa_missed_emi') {
    const missedEntry = OFFLINE_QA_KB.entries.find((e) => e.id === 'missed_emi_what_happens');
    primaryIntent = 'offline_qa';
    reply = missedEntry ? missedEntry.answer[lang] || missedEntry.answer.en : renderSection('emi_repayment');
  } else if (qaHit && (primaryIntent === 'clarify' || primaryIntent === 'greeting' || qaHit.score >= 0.45)) {
    primaryIntent = 'offline_qa';
    reply = qaHit.answer;
  } else {
    reply = renderSection(primaryIntent);
  }

  const label = INTENT_LABELS[primaryIntent] || INTENT_LABELS.clarify;
  const understoodSummary = {
    en: `${label.en} • ${report.sectorName} • ${formatINR(effectiveMargin)} margin${location ? ` • ${location}` : ''}`,
    hi: `${label.hi} • ${report.sectorName} • ${formatINR(effectiveMargin)} बचत${location ? ` • ${location}` : ''}`,
    gu: `${label.gu} • ${report.sectorName} • ${formatINR(effectiveMargin)} બચત${location ? ` • ${location}` : ''}`,
  };

  return {
    reply,
    speechText: prepareForSpeech(reply, lang),
    source: 'gramsathi_ai',
    model: 'GramSathi AI',
    intent: primaryIntent,
    understood: {
      detectedLanguage: lang,
      intent: primaryIntent,
      intentLabel: label,
      detectedIntents: detectedIntents.length > 0 ? detectedIntents : [primaryIntent],
      margin: effectiveMargin,
      marginSource,
      sectorId: report.sectorId,
      sectorName: report.sectorName,
      comparedSectorId,
      location: report.location,
      problemFocus: primaryIntent === 'offline_qa' && detectedIntents[0] === 'offline_qa_missed_emi' ? 'missed_emi_what_happens' : problemMatch?.id || qaHit?.id || null,
      summary: understoodSummary,
    },
    suggestedFollowUps: getSuggestedFollowUps(primaryIntent, lang),
    capitalSplit,
    feasibilityReport: report,
  };
}
