// 100% Offline Browser-Side GramSathi AI v3 Engine (EN / HI / GU)
// Works with ZERO internet AND even when the backend server is stopped.
import { Language } from '../types';
import { normalizeDigits, prepareForSpeech } from './numberToWords';
import { GRAM_KB } from './gramsathi/knowledgeBase';
import { OFFLINE_QA_KB } from './gramsathi/offlineQaKb';

export interface OfflinePlanContext {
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

export interface OfflineHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface OfflineLoanSummary {
  inputMargin: number;
  effectiveMargin: number;
  projectCost: number;
  potentialLoan: number;
  fundingPctActual: number;
  marginPctActual: number;
  excessMargin: number;
  schemeCode: 'MICRO_FINANCE' | 'TERM_LOAN';
  schemeName: { en: string; hi: string; gu: string };
  annualInterestRate: number;
  tenureYears: number;
  moratoriumMonths: number;
  moratoriumQuarters: number;
  repaymentQuarters: number;
  quarterlyInstallment: number;
  moratoriumInterestEstimate: number;
  totalRepayment: number;
  totalInterest: number;
  boundaryNote: { en: string; hi: string; gu: string } | null;
  schedule: Array<{
    quarter: number;
    label: string;
    months: string;
    phase: 'MORATORIUM' | 'REPAYMENT';
    openingBalance: number;
    interest: number;
    principal: number;
    payment: number;
    closingBalance: number;
  }>;
}

export interface OfflineCapitalSplit {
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

export interface OfflineFeasibilitySnapshot {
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

export interface OfflineUnderstoodMeta {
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

export interface OfflineGramSathiResponse {
  reply: string;
  speechText: string;
  source: 'gramsathi_ai';
  model: string;
  intent: string;
  understood: OfflineUnderstoodMeta;
  suggestedFollowUps: [string, string];
  loan: OfflineLoanSummary;
  capitalSplit: OfflineCapitalSplit;
  feasibilityReport: OfflineFeasibilitySnapshot;
}

const fmtINR = (n: number) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

export function calculateOfflineLoan(availableMargin: number): OfflineLoanSummary {
  const inputMargin = Math.max(0, Math.round(Number(availableMargin) || 0));
  const rawProjectCost = Math.round(inputMargin / 0.1);
  const isMicro = rawProjectCost <= 140000;

  const schemeCode: 'MICRO_FINANCE' | 'TERM_LOAN' = isMicro ? 'MICRO_FINANCE' : 'TERM_LOAN';
  const schemeName = isMicro
    ? { en: 'Micro Finance Scheme', hi: 'माइक्रो फाइनेंस योजना', gu: 'માઈક્રો ફાઈનાન્સ યોજના' }
    : { en: 'Term Loan Scheme', hi: 'टर्म लोन योजना', gu: 'ટર્મ લોન યોજના' };
  const annualInterestRate = isMicro ? 6.5 : 8.0;
  const tenureYears = isMicro ? 3 : 7;
  const moratoriumMonths = isMicro ? 3 : 6;
  const maxProject = isMicro ? 140000 : 5000000;
  const maxLoan = isMicro ? 125000 : 4500000;

  let projectCost = Math.min(rawProjectCost, maxProject);
  const ninetyPct = Math.round(projectCost * 0.9);
  const potentialLoan = Math.min(ninetyPct, maxLoan);
  let effectiveMargin = projectCost - potentialLoan;
  let excessMargin = 0;
  let boundaryNote: { en: string; hi: string; gu: string } | null = null;

  if (rawProjectCost > 5000000) {
    excessMargin = Math.max(0, inputMargin - 500000);
    effectiveMargin = 500000;
    boundaryNote = {
      en: `Term Loan caps at ₹50,00,000 project (₹45,00,000 loan). Keep your extra ${fmtINR(excessMargin)} safely as working capital.`,
      hi: `टर्म लोन अधिकतम ₹50,00,000 प्रोजेक्ट (₹45,00,000 लोन) तक है। अतिरिक्त ${fmtINR(excessMargin)} कार्यशील पूंजी में रखें।`,
      gu: `ટર્મ લોન મહત્તમ ₹50,00,000 પ્રોજેક્ટ (₹45,00,000 લોન) સુધી છે. વધારાના ${fmtINR(excessMargin)} કાર્યશીલ મૂડીમાં રાખો.`,
    };
  } else if (isMicro && ninetyPct > maxLoan) {
    const extra = ninetyPct - maxLoan;
    boundaryNote = {
      en: `Micro Finance caps loan at ₹1,25,000, so your effective margin is ${fmtINR(effectiveMargin)} (+${fmtINR(extra)}).`,
      hi: `माइक्रो फाइनेंस में अधिकतम लोन ₹1,25,000 है, इसलिए आपका कुल योगदान ${fmtINR(effectiveMargin)} (+${fmtINR(extra)}) रहेगा।`,
      gu: `માઈક્રો ફાઈનાન્સમાં મહત્તમ લોન ₹1,25,000 હોવાથી તમારું કુલ યોગદાન ${fmtINR(effectiveMargin)} (+${fmtINR(extra)}) થશે.`,
    };
  }

  const totalQuarters = tenureYears * 4;
  const moratoriumQuarters = Math.round(moratoriumMonths / 3);
  const repaymentQuarters = totalQuarters - moratoriumQuarters;
  const rQ = annualInterestRate / 100 / 4;

  const schedule: OfflineLoanSummary['schedule'] = [];
  let balance = potentialLoan;
  let moratInt = 0;

  for (let q = 1; q <= moratoriumQuarters; q++) {
    const interest = Math.round(balance * rQ);
    moratInt += interest;
    schedule.push({
      quarter: q,
      label: `Q${q}`,
      months: `M${(q - 1) * 3 + 1}–M${q * 3}`,
      phase: 'MORATORIUM',
      openingBalance: balance,
      interest,
      principal: 0,
      payment: interest,
      closingBalance: balance,
    });
  }

  const factor = Math.pow(1 + rQ, repaymentQuarters);
  const qEmi =
    repaymentQuarters > 0 && rQ > 0
      ? Math.round((potentialLoan * rQ * factor) / (factor - 1))
      : Math.round(potentialLoan / Math.max(1, repaymentQuarters));

  let repInt = 0;
  for (let i = 1; i <= repaymentQuarters; i++) {
    const q = moratoriumQuarters + i;
    const interest = Math.round(balance * rQ);
    repInt += interest;
    let principal = i === repaymentQuarters ? balance : Math.min(balance, qEmi - interest);
    const payment = principal + interest;
    const opening = balance;
    balance = Math.max(0, balance - principal);
    schedule.push({
      quarter: q,
      label: `Q${q}`,
      months: `M${(q - 1) * 3 + 1}–M${q * 3}`,
      phase: 'REPAYMENT',
      openingBalance: opening,
      interest,
      principal,
      payment,
      closingBalance: balance,
    });
  }

  const totalInterest = moratInt + repInt;
  const totalRepayment = potentialLoan + totalInterest;

  return {
    inputMargin,
    effectiveMargin,
    projectCost,
    potentialLoan,
    fundingPctActual: projectCost > 0 ? Math.round((potentialLoan / projectCost) * 1000) / 10 : 0,
    marginPctActual: projectCost > 0 ? Math.round((effectiveMargin / projectCost) * 1000) / 10 : 0,
    excessMargin,
    schemeCode,
    schemeName,
    annualInterestRate,
    tenureYears,
    moratoriumMonths,
    moratoriumQuarters,
    repaymentQuarters,
    quarterlyInstallment: qEmi,
    moratoriumInterestEstimate: moratInt,
    totalRepayment,
    totalInterest,
    boundaryNote,
    schedule,
  };
}

// GramSathi AI v3 TF-IDF + character 3-gram semantic matcher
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
  feasibility_full: { en: 'Complete Feasibility Summary', hi: 'पूर्ण व्यवहार्यता रिपोर्ट', gu: 'સંપૂર્ણ શક્યતા રિપોર્ટ' },
  multi_intent: { en: 'Combined Multi-Topic Answer', hi: 'संयुक्त प्रश्नों का उत्तर', gu: 'એકસાથે અનેક પ્રશ્નોના જવાબ' },
  offline_qa: { en: 'GramSathi Offline Knowledge Answer', hi: 'ग्रामसाथी ऑफ़लाइन उत्तर', gu: 'ગ્રામસાથી ઓફલાઈન જવાબ' },
  clarify: { en: 'Understanding Your Need', hi: 'आपकी ज़रूरत समझना', gu: 'તમારી જરૂરિયાત સમજવી' },
};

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

function extractMargin(text: string): number | null {
  const norm = normalizeDigits(text || '').toLowerCase();
  const unitMatch = norm.match(/(\d[\d,]*(?:\.\d+)?)\s*(crores?|cr|करोड़|કરોડ|lakhs?|lac|लाख|લાખ|thousands?|k|हज़ार|हजार|હજાર|hajar)/);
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
    ['dairy', ['dairy', 'milk', 'doodh', 'dudh', 'डेयरी', 'दूध', 'ડેરી', 'દૂધ']],
    ['retail', ['kirana', 'grocery', 'general store', 'retail', 'shop', 'किराना', 'राशन', 'દુકાન', 'કરિયાણ']],
    ['textiles', ['tailor', 'tailoring', 'stitch', 'textile', 'garment', 'clothes', 'सिलाई', 'कपड़', 'સિલાઈ', 'કપડ']],
    ['poultry', ['poultry', 'chicken', 'egg', 'hen', 'मुर्गी', 'पोल्ट्री', 'अंडा', 'મરઘ', 'પોલ્ટ્રી', 'ઈંડા']],
    ['agro', ['agri', 'agriculture', 'seed', 'fertilizer', 'farm', 'flour', 'chakki', 'खेती', 'कृषि', 'बीज', 'ખેતી', 'કૃષિ', 'બિયારણ']],
    ['food', ['bakery', 'papad', 'pickle', 'spice', 'food processing', 'masala', 'पापड़', 'अचार', 'मसाला', 'મસાલા', 'અથાણ']],
    ['snacks', ['tea', 'chai', 'snack', 'tiffin', 'चाय', 'नाश्ता', 'टिफिन', 'ચા', 'નાસ્તો', 'ટિફિન']],
    ['beauty', ['beauty', 'parlour', 'parlor', 'salon', 'ब्यूटी', 'पार्लर', 'सैलून', 'બ્યુટી', 'પાર્લર', 'સલૂન']],
    ['digital', ['mobile', 'repair', 'csc', 'computer', 'xerox', 'मोबाइल', 'रिपेयर', 'कंप्यूटर', 'મોબાઇલ', 'રિપેર', 'ઝેરોક્ષ']],
    ['welding', ['welding', 'manufactur', 'paper plate', 'agarbatti', 'detergent', 'निर्माण', 'अगरबत्ती', 'वेल्डिंग', 'વેલ્ડિંગ', 'ઉત્પાદન']],
    ['organic', ['vermicompost', 'organic', 'compost', 'जैविक', 'वर्मीकम्पोस्ट', 'ઓર્ગેનિક']],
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
      if (k.length >= 3 && low.includes(k)) return k.charAt(0).toUpperCase() + k.slice(1);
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

export function buildOfflineGramSathiReport(
  location: string,
  sectorInput: string,
  availableMargin: number,
  lang: Language,
  planContext?: OfflinePlanContext | null
): { loan: OfflineLoanSummary; capitalSplit: OfflineCapitalSplit; report: OfflineFeasibilitySnapshot } {
  const mappedId = SLUG_TO_GRAM_SECTOR[sectorInput] || sectorInput;
  const secId = GRAM_KB.sectors[mappedId] ? mappedId : 'dairy';
  const sec = GRAM_KB.sectors[secId];
  const [regKey, reg] = matchRegion(location);
  const locDisplay =
    location.trim() ||
    (lang === 'hi' ? 'आपके गाँव' : lang === 'gu' ? 'તમારા ગામ' : 'your village');

  const loan = calculateOfflineLoan(availableMargin);
  const isMicro = loan.schemeCode === 'MICRO_FINANCE';
  const fixedAssets = Math.round(loan.projectCost * 0.45);
  const workingCapital = Math.round(loan.projectCost * 0.35);
  const emergencyReserve = Math.round(loan.projectCost * 0.1);
  const setupLicense = Math.max(0, loan.projectCost - fixedAssets - workingCapital - emergencyReserve);

  const opRatio = Number(sec.monthly_op_cost_ratio || 0.28);
  const netPct = Number(sec.expected_net_margin_pct || 18);
  const estMonthlyRevenue = Math.round(loan.projectCost * (opRatio + netPct / 100));
  const estMonthlyOpCost = Math.round(loan.projectCost * opRatio);
  const estMonthlyProfitBeforeEmi = Math.round((estMonthlyRevenue * netPct) / 100);
  const monthlyEmiEquivalent = Math.round(loan.quarterlyInstallment / 3);
  const capitalSplit: OfflineCapitalSplit = {
    fixedAssets,
    fixedAssetsPct: 45,
    workingCapital,
    workingCapitalPct: 35,
    emergencyReserve,
    emergencyReservePct: 10,
    setupLicense,
    setupLicensePct: 10,
    estMonthlyRevenue,
    estMonthlyOpCost,
    estMonthlyProfitBeforeEmi,
    monthlyEmiEquivalent,
    estMonthlySurplusAfterEmi: estMonthlyProfitBeforeEmi - monthlyEmiEquivalent,
  };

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
      : { en: 'High Competition (Stand out on quality)', hi: 'ज्यादा मुकाबला (गुणवत्ता से अलग बनें)', gu: 'વધુ હરીફાઈ (ગુણવત્તાથી અલગ બનો)' }[lang];
  const pp = Number(reg.purchasing_power || 1.0);
  const localMonthlyMarket = Math.round(Math.max(estMonthlyRevenue * 4.5, targetBuyersEst * 320 * pp) / 100) * 100;
  const breakEvenMonths = Number(sec.break_even_months?.[isMicro ? 'micro' : 'term'] || 8);

  const report: OfflineFeasibilitySnapshot = {
    location: locDisplay,
    regionKey: regKey,
    sectorId: secId,
    sectorIcon: sec.icon || '🌾',
    sectorName: sec.name[lang],
    expectedNetMarginPct: netPct,
    breakEvenMonths,
    marketReach: {
      population5to10km: popEst,
      households5to10km: householdsEst,
      targetHouseholds: targetBuyersEst,
      summary:
        lang === 'hi'
          ? `${locDisplay} के 5–10 किमी दायरे में लगभग ${popEst.toLocaleString('en-IN')} लोग (~${householdsEst.toLocaleString('en-IN')} परिवार) हैं, जिनमें ~${targetBuyersEst.toLocaleString('en-IN')} नियमित ग्राहक बन सकते हैं।`
          : lang === 'gu'
          ? `${locDisplay} ના 5–10 કિમીમાં આશરે ${popEst.toLocaleString('en-IN')} લોકો (~${householdsEst.toLocaleString('en-IN')} પરિવારો) છે, જેમાંથી ~${targetBuyersEst.toLocaleString('en-IN')} નિયમિત ગ્રાહક બની શકે.`
          : `Within 5–10 km of ${locDisplay}, an estimated ${popEst.toLocaleString('en-IN')} people (~${householdsEst.toLocaleString('en-IN')} households) live, with ~${targetBuyersEst.toLocaleString('en-IN')} potential repeat buyers.`,
      channels: reg.channels[lang] || [],
    },
    opportunities: (sec.niches[lang] || []).slice(0, 3),
    swot: {
      strengths: [
        lang === 'gu'
          ? `માત્ર ${fmtINR(loan.effectiveMargin)} બચતથી ${fmtINR(loan.projectCost)} નો પ્રોજેક્ટ.`
          : lang === 'hi'
          ? `केवल ${fmtINR(loan.effectiveMargin)} बचत से ${fmtINR(loan.projectCost)} का प्रोजेक्ट।`
          : `Start a ${fmtINR(loan.projectCost)} project with only ${fmtINR(loan.effectiveMargin)} own savings.`,
      ],
      weaknesses: [
        lang === 'gu'
          ? 'વધારે ઉધારી અને હિસાબ ન રાખવાથી રોકડ અટકી શકે છે.'
          : lang === 'hi'
          ? 'ज्यादा उधारी और हिसाब न रखने से पूंजी घट सकती है।'
          : 'Too much udhaar (credit) and missing daily records can drain cash.',
      ],
      opportunities: (sec.niches[lang] || []).slice(0, 3),
      threats: [reg.seasonal_risk[lang], ...(sec.threats[lang] || []).slice(0, 2)],
    },
    threats: {
      seasonalRisk: reg.seasonal_risk[lang],
      sectorThreats: (sec.threats[lang] || []).slice(0, 3),
      mitigation:
        lang === 'gu'
          ? [
              '10% રકમ કટોકટી બચત તરીકે અલગ રાખો.',
              'એક જ ગ્રાહક પર નિર્ભર ન રહો — ઓછામાં ઓછા 3–4 ખરીદદારો રાખો.',
              `પહેલા ${loan.moratoriumMonths} મહિના (મોરેટોરિયમ) માં નિયમિત ગ્રાહકો બનાવો.`,
            ]
          : lang === 'hi'
          ? [
              '10% पूंजी आपातकालीन बचत के रूप में अलग सुरक्षित रखें।',
              'एक ही खरीदार पर निर्भर न रहें — कम से कम 3–4 नियमित ग्राहक जोड़ें।',
              `पहले ${loan.moratoriumMonths} महीने (मोरेटोरियम) का उपयोग ग्राहक बढ़ाने में करें।`,
            ]
          : [
              'Keep 10% of project money untouched as an emergency buffer.',
              'Never rely on a single buyer — keep at least 3–4 regular buyer channels.',
              `Use the ${loan.moratoriumMonths}-month moratorium to build repeat customers.`,
            ],
    },
    competitors: {
      estimatedCount: compEst,
      saturationLevel: satLevel,
      saturationLabel: satLabel,
      summary:
        lang === 'hi'
          ? `${locDisplay} ब्लॉक में लगभग ${compEst} मिलती-जुलती दुकानें/इकाइयाँ हैं। स्थिति: ${satLabel}।`
          : lang === 'gu'
          ? `${locDisplay} વિસ્તારમાં આશરે ${compEst} જેવી જ દુકાનો/એકમો છે. સ્થિતિ: ${satLabel}.`
          : `Estimated ~${compEst} similar units around ${locDisplay}. Status: ${satLabel}.`,
    },
    productValue: {
      localMonthlyMarket,
      unitEconomics: sec.unit_economics[lang],
      pricingStrategy:
        lang === 'hi'
          ? 'शहर से 5% कम दाम से शुरुआत करें और ₹10–₹50 के छोटे पैक दें।'
          : lang === 'gu'
          ? 'શહેર કરતાં 5% ઓછા ભાવે શરૂઆત કરો અને ₹10–₹50 ના નાના પેક રાખો.'
          : 'Start ~5% below town rates and offer affordable ₹10–₹50 starter packs.',
      summary:
        lang === 'hi'
          ? `अनुमानित स्थानीय बाजार मूल्य: ~${fmtINR(localMonthlyMarket)}/माह। दरें: ${sec.unit_economics.hi}।`
          : lang === 'gu'
          ? `અંદાજિત સ્થાનિક બજાર મૂલ્ય: ~${fmtINR(localMonthlyMarket)}/મહિને. ભાવ: ${sec.unit_economics.gu}.`
          : `Estimated local monthly market: ~${fmtINR(localMonthlyMarket)}. Typical pricing: ${sec.unit_economics.en}.`,
    },
    roadmap: sec.roadmap[lang] || [],
  };

  return { loan, capitalSplit, report };
}

function detectAllIntents(query: string, sectors: string[]): string[] {
  const t = normalizeDigits(query || '').toLowerCase();
  const found: string[] = [];
  if (/(miss|missed|late payment|cannot pay|skip|penalty|default|चूक|न भर|लेट|ચૂકી|ન ભરાય|દંડ)/.test(t) && /(emi|installment|किस्त|હપ્તો)/.test(t)) {
    return ['offline_qa_missed_emi'];
  }
  if (/(udhar|udhari|low sales|no customer|power cut|electricity|spoiling|cheap price|price war|making loss|losing money|बिक्री कम|उधार|बिजली|घाटा|नुकसान हो रहा|વેચાણ ઓછું|ઉધાર|વીજળી|ખોટ)/.test(t)) {
    found.push('problem_diagnosis');
  }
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
  if (/(roadmap|step|guide|how to start|kaise shuru|रोडमैप|कैसे शुरू|રોડમેપ|કેવી રીતે શરૂ)/.test(t)) found.push('roadmap');
  if (/(idea|suggest|which business|best business|konsa|kya karu|shu karu|आइडिया|कौन सा|सुझाव|આઈડિયા|કયો ધંધો|સૂચન)/.test(t)) found.push('business_idea');
  if (/(loan|scheme|eligible|eligibility|interest|how much|borrow|लोन|ऋण|योजना|ब्याज|कितना|લોન|યોજના|વ્યાજ|કેટલી)/.test(t)) found.push('loan_calculation');
  if (/(report|feasibility|full plan|complete|रिपोर्ट|विश्लेषण|રિપોર્ટ|વિશ્લેષણ)/.test(t)) found.push('feasibility_full');
  if (/^(hi|hello|hey|namaste|namaskar|kem cho|good morning|good evening|नमस्ते|नमस्कार|નમસ્તે|કેમ છો)/.test(t.trim()) && t.trim().length < 28) {
    found.push('greeting');
  }
  return [...new Set(found)];
}

export function generateOfflineGramSathiReply(
  query: string,
  uiLanguage: Language = 'en',
  history: OfflineHistoryMessage[] = [],
  planContext?: OfflinePlanContext | null
): OfflineGramSathiResponse {
  const cleanQuery = String(query || '').trim();
  const lang = detectLanguage(cleanQuery, uiLanguage);
  const qSectors = extractSectors(cleanQuery);
  const qLoc = extractLocation(cleanQuery);
  const qMargin = extractMargin(cleanQuery);

  let histMargin: number | null = null;
  if (qMargin === null && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === 'user') {
        const m = extractMargin(history[i].content);
        if (m !== null) {
          histMargin = m;
          break;
        }
      }
    }
  }

  const marginSource: OfflineUnderstoodMeta['marginSource'] =
    qMargin !== null ? 'message' : histMargin !== null ? 'history' : planContext?.availableMargin && planContext.availableMargin > 0 ? 'plan' : 'default';
  const effectiveMargin = qMargin ?? histMargin ?? (planContext?.availableMargin && planContext.availableMargin > 0 ? planContext.availableMargin : 100000);
  const sectorInput = qSectors[0] || (planContext?.businessType ? SLUG_TO_GRAM_SECTOR[planContext.businessType] || planContext.businessType : '') || 'dairy';
  const comparedSectorId = qSectors.length >= 2 ? qSectors[1] : null;
  const location = qLoc || String(planContext?.locationName || '').trim() || '';

  const { loan, capitalSplit, report } = buildOfflineGramSathiReport(location, sectorInput, effectiveMargin, lang, planContext);
  const detectedIntents = detectAllIntents(cleanQuery, qSectors);
  const qaHit = matchOfflineQA(cleanQuery, lang);
  let primaryIntent = detectedIntents[0] || (qMargin !== null || qSectors.length > 0 ? 'feasibility_full' : 'clarify');
  const schemeName = loan.schemeName[lang];
  const boundaryLine = loan.boundaryNote ? `\n• ${loan.boundaryNote[lang]}` : '';

  const renderSection = (intentKey: string): string => {
    switch (intentKey) {
      case 'greeting':
        return lang === 'gu'
          ? 'નમસ્તે! હું ગ્રામસાથી AI છું — 100% ઓફલાઈન ચાલતી તમારી ગામડાના ધંધા અને લોન સલાહકાર. તમારી સમસ્યા, ગામનું નામ અથવા બચત જણાવો.'
          : lang === 'hi'
          ? 'नमस्ते! मैं ग्रामसाथी AI हूँ — 100% ऑफ़लाइन चलने वाली आपकी ग्रामीण व्यवसाय व लोन साथी। अपनी समस्या, गाँव या बचत बताएं।'
          : 'Namaste! I am GramSathi AI — your 100% offline village business and loan guide. Share your problem, village, or savings to get started.';

      case 'scheme_comparison':
        return lang === 'gu'
          ? `માઈક્રો ફાઈનાન્સ vs ટર્મ લોન:\n• માઈક્રો ફાઈનાન્સ (₹1.40 લાખ સુધી): 90% લોન (મહત્તમ ₹1.25 લાખ) | 6.5% વ્યાજ | 3 વર્ષ | 3 મહિના છૂટ.\n• ટર્મ લોન (₹1.40–₹50 લાખ): 90% લોન (મહત્તમ ₹45 લાખ) | 8% વ્યાજ | 7 વર્ષ | 6 મહિના છૂટ.\n• તમારા ${fmtINR(effectiveMargin)} માટે યોગ્ય: ${schemeName}.`
          : lang === 'hi'
          ? `माइक्रो फाइनेंस बनाम टर्म लोन:\n• माइक्रो फाइनेंस (₹1.40 लाख तक): 90% लोन (अधिकतम ₹1.25 लाख) | 6.5% ब्याज | 3 वर्ष | 3 माह छूट।\n• टर्म लोन (₹1.40–₹50 लाख): 90% लोन (अधिकतम ₹45 लाख) | 8% ब्याज | 7 वर्ष | 6 माह छूट।\n• आपके ${fmtINR(effectiveMargin)} पर लागू: ${schemeName}।`
          : `Micro Finance vs Term Loan:\n• Micro Finance (up to ₹1.40 lakh): 90% loan (max ₹1.25 lakh) | 6.5% p.a. | 3 yrs | 3-mo moratorium.\n• Term Loan (₹1.40–₹50 lakh): 90% loan (max ₹45 lakh) | 8% p.a. | 7 yrs | 6-mo moratorium.\n• For your ${fmtINR(effectiveMargin)} margin: ${schemeName}.`;

      case 'scheme_boundary':
        return lang === 'gu'
          ? '₹1.40 લાખ સીમા નિયમ: માઈક્રો ફાઈનાન્સમાં મહત્તમ લોન ₹1,25,000 (6.5%, 3 વર્ષ, ₹15,000 તમારું યોગદાન). ટર્મ લોનમાં ₹1,26,000 લોન (8%, 7 વર્ષ).'
          : lang === 'hi'
          ? '₹1.40 लाख सीमा नियम: माइक्रो फाइनेंस में अधिकतम लोन ₹1,25,000 (6.5%, 3 वर्ष, ₹15,000 योगदान)। टर्म लोन में ₹1,26,000 लोन (8%, 7 वर्ष)।'
          : 'At ₹1,40,000 project cost: Micro Finance caps loan at ₹1,25,000 (6.5%, 3 yrs, ₹15,000 own margin). Term Loan gives ₹1,26,000 (8%, 7 yrs).';

      case 'business_comparison': {
        const s1 = GRAM_KB.sectors[report.sectorId];
        const s2 = GRAM_KB.sectors[comparedSectorId || 'retail'];
        return `${s1.name[lang]} vs ${s2.name[lang]} (${fmtINR(loan.projectCost)}):\n• ${s1.name[lang]}: ~${s1.expected_net_margin_pct}% margin, ${s1.break_even_months.micro}–${s1.break_even_months.term} mo break-even.\n• ${s2.name[lang]}: ~${s2.expected_net_margin_pct}% margin, ${s2.break_even_months.micro}–${s2.break_even_months.term} mo break-even.`;
      }

      case 'loan_calculation':
      case 'emi_repayment':
        return lang === 'gu'
          ? `${fmtINR(effectiveMargin)} માર્જિન માટે ગણતરી:\n• કુલ પ્રોજેક્ટ ખર્ચ: ${fmtINR(loan.projectCost)}\n• તમારું યોગદાન: ${fmtINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• સંભવિત લોન: ${fmtINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• યોજના: ${schemeName} (${loan.annualInterestRate}%, ${loan.tenureYears} વર્ષ, ${loan.moratoriumMonths} મહિના છૂટ)\n• ત્રિમાસિક હપ્તો: ${fmtINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} હપ્તા) | કુલ ચુકવણી: ${fmtINR(loan.totalRepayment)}${boundaryLine}`
          : lang === 'hi'
          ? `${fmtINR(effectiveMargin)} योगदान पर सटीक गणना:\n• कुल परियोजना लागत: ${fmtINR(loan.projectCost)}\n• आपका योगदान: ${fmtINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• संभावित लोन: ${fmtINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• योजना: ${schemeName} (${loan.annualInterestRate}%, ${loan.tenureYears} वर्ष, ${loan.moratoriumMonths} माह छूट)\n• तिमाही किस्त: ${fmtINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} किस्तें) | कुल भुगतान: ${fmtINR(loan.totalRepayment)}${boundaryLine}`
          : `Loan Breakdown for ${fmtINR(effectiveMargin)} Margin:\n• Total Project Cost: ${fmtINR(loan.projectCost)}\n• Your Contribution: ${fmtINR(loan.effectiveMargin)} (${loan.marginPctActual}%)\n• Potential Loan: ${fmtINR(loan.potentialLoan)} (${loan.fundingPctActual}%)\n• Scheme: ${schemeName} (${loan.annualInterestRate}% p.a., ${loan.tenureYears} yrs, ${loan.moratoriumMonths}-mo moratorium)\n• Quarterly EMI: ${fmtINR(loan.quarterlyInstallment)} (${loan.repaymentQuarters} quarters) | Total Repayment: ${fmtINR(loan.totalRepayment)}${boundaryLine}`;

      case 'moratorium':
        return lang === 'gu'
          ? `${schemeName} માં ${loan.moratoriumMonths} મહિનાની મોરેટોરિયમ છૂટ મળે છે (અંદાજિત વ્યાજ: ${fmtINR(loan.moratoriumInterestEstimate)}). ત્યારબાદ ${fmtINR(loan.quarterlyInstallment)} નો ત્રિમાસિક હપ્તો શરૂ થાય.`
          : lang === 'hi'
          ? `${schemeName} में ${loan.moratoriumMonths} महीने की मोरेटोरियम छूट मिलती है (अनुमानित ब्याज: ${fmtINR(loan.moratoriumInterestEstimate)})। इसके बाद ${fmtINR(loan.quarterlyInstallment)} की तिमाही किस्त शुरू होती है।`
          : `Under ${schemeName}, you get a ${loan.moratoriumMonths}-month moratorium (~${fmtINR(loan.moratoriumInterestEstimate)} accrued interest). Full quarterly EMIs of ${fmtINR(loan.quarterlyInstallment)} start after.`;

      case 'documents':
        return qaHit?.answer || 'Aadhaar/Voter ID, Residence proof, Income/Category certificate (if applicable), Bank Passbook showing 10% margin, 2 photos, and printed report.';

      case 'training':
        return lang === 'gu'
          ? 'જિલ્લાના RSETI અથવા KVK માંથી 6 થી 30 દિવસની મફત તાલીમ લો — ત્યાં ધંધાની રીત, હિસાબ અને લોન અરજીમાં પણ મદદ મળે છે.'
          : lang === 'hi'
          ? 'जिले के RSETI या KVK से 6–30 दिन का मुफ्त प्रशिक्षण लें — वहाँ कौशल, हिसाब-किताब और लोन आवेदन में पूरी मदद मिलती है।'
          : 'Join a FREE 6–30 day practical course at your district RSETI or KVK for hands-on skills, bookkeeping, and loan help.';

      case 'budget_split':
        return `Safe Split for ${fmtINR(loan.projectCost)}:\n• Setup (45%): ${fmtINR(capitalSplit.fixedAssets)}\n• Working Capital (35%): ${fmtINR(capitalSplit.workingCapital)}\n• Emergency Cash (10%): ${fmtINR(capitalSplit.emergencyReserve)}\n• Licences & Transport (10%): ${fmtINR(capitalSplit.setupLicense)}`;

      case 'reduce_investment':
        return lang === 'gu'
          ? 'ખર્ચ ઘટાડવાના ઉપાય: ઘરેથી શરૂ કરો, વપરાયેલા સાધનો તપાસો, પહેલા 30 દિવસ માત્ર ઝડપથી વેચાતો માલ રાખો અને 35% રોકડ અલગ રાખો.'
          : lang === 'hi'
          ? 'खर्च घटाने के उपाय: घर से शुरू करें, जाँचे हुए सेकंड-हैंड उपकरण देखें, शुरुआत में कम ज़रूरी स्टॉक रखें और 35% नकद अलग रखें।'
          : 'Start lean from home, check inspected second-hand tools, stock only fast-moving core items first, and keep 35% as cash reserve.';

      case 'profit_margin':
      case 'how_many_customers':
        return `${report.sectorName} (${fmtINR(loan.projectCost)}):\n• Est. Monthly Sales: ${fmtINR(capitalSplit.estMonthlyRevenue)}\n• Profit before EMI (~${report.expectedNetMarginPct}%): ${fmtINR(capitalSplit.estMonthlyProfitBeforeEmi)}/mo\n• Monthly EMI Reserve: ${fmtINR(capitalSplit.monthlyEmiEquivalent)}\n• Est. Surplus: ${fmtINR(capitalSplit.estMonthlySurplusAfterEmi)}/mo | Break-even: ~${report.breakEvenMonths} mo.`;

      case 'swot':
        return `SWOT for ${report.sectorName}:\n• Strength: ${report.swot.strengths[0]}\n• Weakness: ${report.swot.weaknesses[0]}\n• Opportunity: ${report.swot.opportunities[0]}\n• Threat: ${report.swot.threats[0]}`;

      case 'threats_risks':
        return `Key Risks for ${report.sectorName}:\n1. ${report.threats.seasonalRisk}\n2. ${report.threats.sectorThreats[0] || ''}\nSafety:\n• ${report.threats.mitigation[0]}\n• ${report.threats.mitigation[1]}`;

      case 'competitors':
        return report.competitors.summary;

      case 'pricing':
        return `${report.productValue.summary}\n• ${report.productValue.pricingStrategy}`;

      case 'market_reach':
        return `${report.marketReach.summary}\n• ${report.marketReach.channels.slice(0, 3).join(', ')}`;

      case 'roadmap':
        return report.roadmap.map((s, i) => `${i + 1}. ${s}`).join('\n');

      case 'business_idea':
        return `${fmtINR(effectiveMargin)} → ${fmtINR(loan.projectCost)} project (${fmtINR(loan.potentialLoan)} loan, ${schemeName}).\n• Top match: ${report.sectorName} (~${report.expectedNetMarginPct}% margin).\n• Niche: ${report.opportunities[0]}`;

      case 'problem_diagnosis':
        return qaHit?.answer || report.threats.mitigation.map((m) => `• ${m}`).join('\n');

      case 'feasibility_full':
        return `${renderSection('loan_calculation')}\n\n• ${report.marketReach.summary}\n• ${report.competitors.summary}\n• ${report.opportunities[0]}\n• Step 1: ${report.roadmap[0]}`;

      default:
        return lang === 'gu'
          ? 'હું તમારી વાત સમજવા માંગુ છું! કૃપા કરીને ગામનું નામ, તમારી બચત અને તમારો પ્રશ્ન (લોન, આઈડિયા, ઉધારી, જામીન, કે વેચાણ) લખો.'
          : lang === 'hi'
          ? 'मैं आपकी बात ठीक से समझना चाहती हूँ! कृपया अपना गाँव, बचत और सवाल (लोन, आइडिया, उधारी, गारंटी या बिक्री) लिखें।'
          : 'I want to help accurately! Try asking about your village, savings/margin, loan & EMI, collateral, udhaar rules, women/SHG benefits, or low sales.';
    }
  };

  let reply = '';
  const actionable = detectedIntents.filter((i) => i !== 'greeting');
  if (actionable.length >= 2) {
    primaryIntent = 'multi_intent';
    reply = actionable.slice(0, 3).map((i) => renderSection(i)).join('\n\n');
  } else if (primaryIntent === 'offline_qa_missed_emi') {
    const missedEntry = OFFLINE_QA_KB.entries.find((e) => e.id === 'missed_emi_what_happens');
    primaryIntent = 'offline_qa';
    reply = missedEntry ? missedEntry.answer[lang] || missedEntry.answer.en : renderSection('emi_repayment');
  } else if (qaHit && (primaryIntent === 'clarify' || primaryIntent === 'greeting' || qaHit.score >= 0.36)) {
    primaryIntent = 'offline_qa';
    reply = qaHit.answer;
  } else {
    reply = renderSection(primaryIntent);
  }

  const label = INTENT_LABELS[primaryIntent] || INTENT_LABELS.clarify;
  const followUps: [string, string] =
    lang === 'gu'
      ? ['મારી ત્રિમાસિક હપ્તા ગણતરી બતાવો', 'શું જામીન જોઈએ? ઉધારીથી કેમ બચવું?']
      : lang === 'hi'
      ? ['मेरी तिमाही किस्त कितनी होगी?', 'क्या जमीन गिरवी रखनी होगी?']
      : ['What will my quarterly EMI be?', 'Do I need collateral or guarantee?'];

  return {
    reply,
    speechText: prepareForSpeech(reply, lang),
    source: 'gramsathi_ai',
    model: 'GramSathi AI (100% Offline)',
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
      problemFocus: primaryIntent === 'offline_qa' && detectedIntents[0] === 'offline_qa_missed_emi' ? 'missed_emi_what_happens' : qaHit?.id || null,
      summary: {
        en: `${label.en} • ${report.sectorName} • ${fmtINR(effectiveMargin)}${location ? ` • ${location}` : ''}`,
        hi: `${label.hi} • ${report.sectorName} • ${fmtINR(effectiveMargin)}${location ? ` • ${location}` : ''}`,
        gu: `${label.gu} • ${report.sectorName} • ${fmtINR(effectiveMargin)}${location ? ` • ${location}` : ''}`,
      },
    },
    suggestedFollowUps: followUps,
    loan,
    capitalSplit,
    feasibilityReport: report,
  };
}
