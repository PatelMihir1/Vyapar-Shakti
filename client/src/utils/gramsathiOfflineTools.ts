// GramSathi AI v3 — 100% Offline Rural Entrepreneurship Power Tools
// 1. 5-Question Business Idea Finder Quiz (ranks all 14 sectors)
// 2. Daily Hisab / Khata Ledger (Sales, Expense, Udhaar + EMI goal)
// 3. Loan Application Document Readiness Checklist
// 4. Offline CSV Repayment Export
import { Language } from '../types';
import { GRAM_KB } from './gramsathi/knowledgeBase';
import { calculateOfflineLoan, OfflineLoanSummary } from './gramsathiOffline';

export interface QuizAnswers {
  space: 'home' | 'road';
  animals: 'yes' | 'no';
  skill: 'farming' | 'selling' | 'craft' | 'tech';
  speed: 'daily' | 'batch';
  women: 'yes' | 'no';
}

export interface QuizRankedIdea {
  id: string;
  icon: string;
  name: string;
  fit: number;
  marginPct: number;
  breakEven: number;
  reasons: string[];
}

const SECTOR_META: Record<
  string,
  { space: 'home' | 'road'; animals: boolean; skill: 'farming' | 'selling' | 'craft' | 'tech'; speed: 'daily' | 'batch'; womenFriendly: boolean; minProj: number }
> = {
  dairy: { space: 'home', animals: true, skill: 'farming', speed: 'daily', womenFriendly: true, minProj: 60000 },
  retail: { space: 'road', animals: false, skill: 'selling', speed: 'daily', womenFriendly: true, minProj: 70000 },
  textiles: { space: 'home', animals: false, skill: 'craft', speed: 'daily', womenFriendly: true, minProj: 35000 },
  poultry: { space: 'home', animals: true, skill: 'farming', speed: 'batch', womenFriendly: true, minProj: 80000 },
  agro: { space: 'road', animals: false, skill: 'tech', speed: 'daily', womenFriendly: false, minProj: 110000 },
  food: { space: 'home', animals: false, skill: 'craft', speed: 'daily', womenFriendly: true, minProj: 40000 },
  snacks: { space: 'road', animals: false, skill: 'craft', speed: 'daily', womenFriendly: true, minProj: 35000 },
  beauty: { space: 'home', animals: false, skill: 'craft', speed: 'daily', womenFriendly: true, minProj: 40000 },
  digital: { space: 'road', animals: false, skill: 'tech', speed: 'daily', womenFriendly: false, minProj: 60000 },
  welding: { space: 'road', animals: false, skill: 'tech', speed: 'batch', womenFriendly: false, minProj: 90000 },
  organic: { space: 'home', animals: false, skill: 'farming', speed: 'batch', womenFriendly: true, minProj: 30000 },
  handicraft: { space: 'home', animals: false, skill: 'craft', speed: 'batch', womenFriendly: true, minProj: 25000 },
  water: { space: 'road', animals: false, skill: 'selling', speed: 'daily', womenFriendly: false, minProj: 180000 },
  goat: { space: 'home', animals: true, skill: 'farming', speed: 'batch', womenFriendly: true, minProj: 50000 },
};

export function rankIdeasFromQuiz(
  answers: QuizAnswers,
  marginCapital: number,
  lang: Language = 'en'
): { loan: OfflineLoanSummary; top3: QuizRankedIdea[]; all: QuizRankedIdea[] } {
  const loan = calculateOfflineLoan(marginCapital || 100000);
  const proj = loan.projectCost || 1000000;
  const results: QuizRankedIdea[] = (Object.values(GRAM_KB.sectors) as any[]).map((sec) => {
    const m = SECTOR_META[sec.id] || {};
    let score = 52;
    const reasons: string[] = [];

    if (answers.space === 'home' && m.space === 'home') {
      score += 16;
      reasons.push(lang === 'hi' ? 'घर से बिना महंगी दुकान के शुरू' : lang === 'gu' ? 'મોંઘી દુકાન વગર ઘરેથી શરૂ' : 'Runs right from home with low rent');
    } else if (answers.space === 'road' && m.space === 'road') {
      score += 16;
      reasons.push(lang === 'hi' ? 'मुख्य सड़क पर तेज़ बिक्री' : lang === 'gu' ? 'મુખ્ય રસ્તા પર ઝડપી વેચાણ' : 'Ideal for main-road footfall');
    } else if (answers.space === 'home' && m.space === 'road') {
      score -= 12;
    }

    if (answers.animals === 'yes' && m.animals) {
      score += 14;
      reasons.push(lang === 'hi' ? 'पशुपालन से लगातार मांग' : lang === 'gu' ? 'પશુપાલનથી કાયમી માંગ' : 'Steady rural livestock demand');
    } else if (answers.animals === 'no' && m.animals) {
      score -= 22;
    }

    if (answers.skill && m.skill === answers.skill) {
      score += 15;
      reasons.push(lang === 'hi' ? 'आपकी रुचि व हुनर से सीधा मेल' : lang === 'gu' ? 'તમારી આવડત સાથે સીધું મેળ' : 'Matches your skill & interest');
    }

    if (answers.speed && m.speed === answers.speed) score += 8;

    if (answers.women === 'yes' && m.womenFriendly) {
      score += 9;
      reasons.push(lang === 'hi' ? 'महिला व सखी मंडल (SHG) के लिए अनुकूल' : lang === 'gu' ? 'મહિલા અને સખી મંડળ માટે અનુકૂળ' : 'Great for women & SHG units');
    }

    if (proj >= (m.minProj || 0)) score += 7;
    else score -= 18;

    score += Math.min(8, Math.round((sec.expected_net_margin_pct || 18) / 5));

    return {
      id: sec.id,
      icon: sec.icon || '🌾',
      name: sec.name[lang] || sec.name.en,
      fit: Math.max(25, Math.min(98, score)),
      marginPct: sec.expected_net_margin_pct,
      breakEven: sec.break_even_months[loan.schemeCode === 'MICRO_FINANCE' ? 'micro' : 'term'],
      reasons: reasons.slice(0, 2),
    };
  });

  results.sort((a, b) => b.fit - a.fit);
  return { loan, top3: results.slice(0, 3), all: results };
}

// ── Daily Hisab / Khata Ledger (100% localStorage) ──
export interface LedgerEntry {
  id: number;
  date: string;
  type: 'sale' | 'expense' | 'udhaar';
  amount: number;
  note: string;
}

const LEDGER_KEY = 'gramsathi_hisab_ledger_v1';

export function loadLedger(): LedgerEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LEDGER_KEY) || '[]');
  } catch {
    return [];
  }
}

export function addLedgerEntry(type: 'sale' | 'expense' | 'udhaar', amount: number, note: string): LedgerEntry[] {
  const val = Math.max(0, Math.round(Number(amount) || 0));
  if (!val) return loadLedger();
  const list = loadLedger();
  list.unshift({
    id: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    type,
    amount: val,
    note: String(note || '').trim().slice(0, 80),
  });
  try {
    localStorage.setItem(LEDGER_KEY, JSON.stringify(list.slice(0, 300)));
  } catch {
    // ignore storage errors
  }
  return list;
}

export function deleteLedgerEntry(id: number): LedgerEntry[] {
  const list = loadLedger().filter((e) => e.id !== id);
  try {
    localStorage.setItem(LEDGER_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  return list;
}

export function summarizeLedger(entries: LedgerEntry[], quarterlyEmi = 0) {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().slice(0, 10);
  let todaySales = 0;
  let monthSales = 0;
  let monthExpense = 0;
  let totalUdhaar = 0;
  for (const e of entries) {
    if (e.date === today && e.type === 'sale') todaySales += e.amount;
    if (String(e.date).startsWith(monthPrefix)) {
      if (e.type === 'sale') monthSales += e.amount;
      if (e.type === 'expense') monthExpense += e.amount;
    }
    if (e.type === 'udhaar') totalUdhaar += e.amount;
  }
  const monthProfit = monthSales - monthExpense;
  const monthlyEmiTarget = Math.round((Number(quarterlyEmi) || 0) / 3);
  const emiProgressPct = monthlyEmiTarget > 0 ? Math.max(0, Math.min(100, Math.round((monthProfit / monthlyEmiTarget) * 100))) : 0;
  return { todaySales, monthSales, monthExpense, monthProfit, totalUdhaar, monthlyEmiTarget, emiProgressPct };
}

// ── Loan Application Document Readiness Checklist (100% localStorage) ──
const CHECKLIST_KEY = 'gramsathi_checklist_v1';

export const CHECKLIST_ITEMS = [
  { id: 'aadhaar', en: 'Aadhaar Card & Voter ID / PAN Card copy', hi: 'आधार कार्ड और वोटर आईडी / पैन कार्ड कॉपी', gu: 'આધાર કાર્ડ અને ચૂંટણી કાર્ડ / પાન કાર્ડ નકલ' },
  { id: 'residence', en: 'Village Residence / Gram Panchayat Certificate', hi: 'निवास / ग्राम पंचायत प्रमाण पत्र', gu: 'રહેઠાણ / ગ્રામ પંચાયતનો દાખલો' },
  { id: 'income', en: 'Income & Category Certificate (if applicable)', hi: 'आय और जाति प्रमाण पत्र (यदि लागू हो)', gu: 'આવક અને જાતિનો દાખલો (જો લાગુ પડે)' },
  { id: 'passbook', en: 'Bank Passbook showing your 10% margin savings', hi: 'बैंक पासबुक कॉपी (आपकी 10% बचत सहित)', gu: 'બેંક પાસબુક નકલ (10% બચત સાથે)' },
  { id: 'photos', en: '2–4 recent passport-size photographs', hi: '2 से 4 हाल की पासपोर्ट फोटो', gu: '2 થી 4 પાસપોર્ટ સાઈઝ ફોટા' },
  { id: 'report', en: 'Printed GramSathi Business & EMI Report', hi: 'ग्रामसाथी से प्रिंट की गई व्यापार व किस्त रिपोर्ट', gu: 'ગ્રામસાથીમાંથી પ્રિન્ટ કરેલો ધંધા અને હપ્તાનો રિપોર્ટ' },
  { id: 'local_check', en: 'Asked 10–15 village families about local demand', hi: 'गाँव के 10 से 15 परिवारों से मांग की जांच की', gu: 'ગામના 10 થી 15 પરિવારો પાસેથી માંગની ખાતરી કરી' },
  { id: 'rseti', en: 'Checked free RSETI / KVK skill training dates', hi: 'मुफ्त RSETI / KVK प्रशिक्षण की जानकारी ली', gu: 'મફત RSETI / KVK તાલીમની માહિતી મેળવી' },
];

export function loadChecklist(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveChecklist(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

// ── Offline CSV Repayment Export ──
export function exportScheduleCSV(loan: OfflineLoanSummary, sectorName: string, location: string): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['Location', 'Business', 'Scheme', 'Quarter', 'Months', 'Phase', 'Opening Balance (INR)', 'Interest (INR)', 'Principal (INR)', 'Total Payment (INR)', 'Closing Balance (INR)'];
  const rows = [header.join(',')];
  for (const r of loan.schedule) {
    rows.push([
      esc(location), esc(sectorName), esc(loan.schemeName.en),
      r.label, esc(r.months), r.phase,
      r.openingBalance, r.interest, r.principal, r.payment, r.closingBalance,
    ].join(','));
  }
  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `gramsathi-repayment-${loan.schemeCode.toLowerCase()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
