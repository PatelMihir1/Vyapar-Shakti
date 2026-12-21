import { LOAN_SCHEMES } from '../data/seedData.js';
import { Language, LoanSchemeRule } from '../types/domain.js';

export type MoratoriumInterestMode = 'ACCRUED_SEPARATELY' | 'CAPITALIZED';

export interface LoanCalculationInput {
  availableMargin: number;
  preferredScheme?: 'AUTO' | 'MICRO_FINANCE' | 'TERM_LOAN';
  overrideProjectCost?: number;
  moratoriumInterestMode?: MoratoriumInterestMode;
}

export interface QuarterlyInstallmentRow {
  quarter: number;
  label: string;
  phase: 'MORATORIUM' | 'REPAYMENT';
  monthRange: string;
  openingBalance: number;
  principalDue: number;
  interestDue: number;
  installmentAmount: number;
  closingBalance: number;
  cumulativePaid: number;
}

export interface LoanCalculationResult {
  inputMargin: number;
  rawProjectCost: number;
  rawPotentialLoan: number;
  projectCost: number;
  effectiveMargin: number;
  excessMargin: number;
  potentialLoan: number;
  fundingPctActual: number;
  marginPctActual: number;
  scheme: LoanSchemeRule;
  boundaryNotes: {
    code: string;
    hi: string;
    gu: string;
    en: string;
  }[];
  atExactBoundary140k: boolean;
  alternativeSchemeComparison?: {
    code: 'MICRO_FINANCE' | 'TERM_LOAN';
    name: { hi: string; gu: string; en: string };
    projectCost: number;
    loanAmount: number;
    effectiveMargin: number;
    annualInterestRate: number;
    tenureYears: number;
    moratoriumMonths: number;
    estimatedQuarterlyInstallment: number;
  };
  moratoriumInterestMode: MoratoriumInterestMode;
  moratoriumInterestEstimate: number;
  totalQuarters: number;
  moratoriumQuarters: number;
  repaymentQuarters: number;
  quarterlyInstallment: number;
  totalInterestRepaymentPhase: number;
  totalInterestIncludingMoratorium: number;
  totalRepayment: number;
  firstRepaymentDate: string;
  additionalCapitalRequired: number;
  schemeSelectionReason: { hi: string; gu: string; en: string };
  explanations: {
    level1Simple: { hi: string; gu: string; en: string };
    level2How: { hi: string; gu: string; en: string };
    level3Details: { hi: string; gu: string; en: string };
  };
  disclaimer: { hi: string; gu: string; en: string };
  schedule: QuarterlyInstallmentRow[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const roundRupee = (n: number): number => Math.round(n);

export const formatINR = (amount: number): string => {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
};

function computeReducingQuarterlyEMI(principal: number, annualRatePct: number, numQuarters: number): number {
  if (principal <= 0 || numQuarters <= 0) return 0;
  const r = annualRatePct / 100 / 4; // quarterly rate
  if (r === 0) return round2(principal / numQuarters);
  const factor = Math.pow(1 + r, numQuarters);
  return round2((principal * r * factor) / (factor - 1));
}

function buildSchedule(
  loanPrincipal: number,
  annualRatePct: number,
  tenureYears: number,
  moratoriumMonths: number,
  mode: MoratoriumInterestMode
): {
  schedule: QuarterlyInstallmentRow[];
  totalQuarters: number;
  moratoriumQuarters: number;
  repaymentQuarters: number;
  moratoriumInterestEstimate: number;
  quarterlyInstallment: number;
  totalInterestRepaymentPhase: number;
  totalInterestIncludingMoratorium: number;
  totalRepayment: number;
  firstRepaymentDate: string;
} {
  const totalQuarters = tenureYears * 4;
  const moratoriumQuarters = Math.round(moratoriumMonths / 3);
  const repaymentQuarters = Math.max(1, totalQuarters - moratoriumQuarters);
  const r = annualRatePct / 100 / 4;

  const schedule: QuarterlyInstallmentRow[] = [];
  let balance = loanPrincipal;
  let moratoriumInterestEstimate = 0;
  let cumulativePaid = 0;

  for (let q = 1; q <= moratoriumQuarters; q++) {
    const opening = round2(balance);
    const interest = round2(opening * r);
    moratoriumInterestEstimate = round2(moratoriumInterestEstimate + interest);
    const closing = mode === 'CAPITALIZED' ? round2(opening + interest) : opening;
    balance = closing;
    const startM = (q - 1) * 3 + 1;
    const endM = q * 3;
    schedule.push({
      quarter: q,
      label: `Q${q}`,
      phase: 'MORATORIUM',
      monthRange: `M${startM}-M${endM}`,
      openingBalance: opening,
      principalDue: 0,
      interestDue: interest,
      installmentAmount: mode === 'ACCRUED_SEPARATELY' ? interest : 0,
      closingBalance: closing,
      cumulativePaid: round2(
        mode === 'ACCRUED_SEPARATELY' ? (cumulativePaid += interest) : cumulativePaid
      ),
    });
  }

  const repaymentStartPrincipal = balance;
  const emi = computeReducingQuarterlyEMI(repaymentStartPrincipal, annualRatePct, repaymentQuarters);
  let totalInterestRepaymentPhase = 0;

  for (let i = 1; i <= repaymentQuarters; i++) {
    const q = moratoriumQuarters + i;
    const opening = round2(balance);
    const interest = round2(opening * r);
    let principalDue = round2(emi - interest);
    let installment = emi;

    if (i === repaymentQuarters || principalDue > opening) {
      principalDue = opening;
      installment = round2(principalDue + interest);
    }

    const closing = round2(Math.max(0, opening - principalDue));
    balance = closing;
    totalInterestRepaymentPhase = round2(totalInterestRepaymentPhase + interest);
    cumulativePaid = round2(cumulativePaid + installment);

    const startM = (q - 1) * 3 + 1;
    const endM = q * 3;
    schedule.push({
      quarter: q,
      label: `Q${q}`,
      phase: 'REPAYMENT',
      monthRange: `M${startM}-M${endM}`,
      openingBalance: opening,
      principalDue,
      interestDue: interest,
      installmentAmount: installment,
      closingBalance: closing,
      cumulativePaid,
    });
  }

  const totalInterestIncludingMoratorium =
    mode === 'CAPITALIZED'
      ? round2(moratoriumInterestEstimate + totalInterestRepaymentPhase)
      : round2(moratoriumInterestEstimate + totalInterestRepaymentPhase);

  const totalRepayment =
    mode === 'CAPITALIZED'
      ? round2(loanPrincipal + totalInterestIncludingMoratorium)
      : round2(loanPrincipal + moratoriumInterestEstimate + totalInterestRepaymentPhase);

  const firstRepay = new Date();
  firstRepay.setMonth(firstRepay.getMonth() + moratoriumMonths);
  const firstRepaymentDate = firstRepay.toISOString().slice(0, 10);

  return {
    schedule,
    totalQuarters,
    moratoriumQuarters,
    repaymentQuarters,
    moratoriumInterestEstimate,
    quarterlyInstallment: emi,
    totalInterestRepaymentPhase,
    totalInterestIncludingMoratorium,
    totalRepayment,
    firstRepaymentDate,
  };
}

export function calculateLoanDetails(input: LoanCalculationInput): LoanCalculationResult {
  const inputMargin = Math.max(0, Number(input.availableMargin) || 0);
  const mode: MoratoriumInterestMode = input.moratoriumInterestMode || 'ACCRUED_SEPARATELY';
  const micro = LOAN_SCHEMES[0];
  const term = LOAN_SCHEMES[1];

  const rawProjectCost = input.overrideProjectCost && input.overrideProjectCost > 0
    ? roundRupee(input.overrideProjectCost)
    : roundRupee(inputMargin / 0.10);

  const rawPotentialLoan = roundRupee(rawProjectCost * 0.90);
  const boundaryNotes: LoanCalculationResult['boundaryNotes'] = [];

  if (inputMargin === 0 && !input.overrideProjectCost) {
    boundaryNotes.push({
      code: 'ZERO_MARGIN',
      hi: 'कृपया कम से कम कुछ स्वयं का योगदान (मार्जिन) दर्ज करें ताकि 90:10 के नियम से परियोजना लागत निकाली जा सके।',
      gu: 'કૃપા કરીને 90:10 નિયમથી પ્રોજેક્ટ ખર્ચ ગણવા માટે પોતાનું યોગદાન (માર્જિન) દાખલ કરો.',
      en: 'Please enter a positive margin contribution to calculate project cost under the 90:10 funding model.',
    });
  }

  // Determine scheme
  let scheme: LoanSchemeRule;
  const atExactBoundary140k = rawProjectCost === 140000;

  if (input.preferredScheme === 'MICRO_FINANCE' && rawProjectCost <= 140000) {
    scheme = micro;
  } else if (input.preferredScheme === 'TERM_LOAN' && rawProjectCost >= 140000) {
    scheme = term;
  } else if (rawProjectCost < 140000) {
    scheme = micro;
  } else if (rawProjectCost === 140000) {
    scheme = micro; // default Micro at exact boundary, while showing Term Loan comparison!
  } else {
    scheme = term;
  }

  // Handle user forcing Micro above 1.40L
  if (input.preferredScheme === 'MICRO_FINANCE' && rawProjectCost > 140000) {
    scheme = term;
    boundaryNotes.push({
      code: 'EXCEEDS_MICRO_MAX',
      hi: `₹1.40 लाख से अधिक परियोजना लागत (${formatINR(rawProjectCost)}) के लिए माइक्रो फाइनेंस लागू नहीं होता, इसलिए टर्म लोन योजना चुनी गई है।`,
      gu: `₹1.40 લાખથી વધુ પ્રોજેક્ટ ખર્ચ (${formatINR(rawProjectCost)}) માટે માઈક્રો ફાઈનાન્સ લાગુ પડતું નથી, તેથી ટર્મ લોન યોજના પસંદ કરાઈ છે.`,
      en: `Project cost (${formatINR(rawProjectCost)}) exceeds the ₹1.40 lakh Micro Finance limit, so Term Loan Scheme has been applied.`,
    });
  }

  // Handle user forcing Term below 1.40L
  if (input.preferredScheme === 'TERM_LOAN' && rawProjectCost < 140000) {
    scheme = micro;
    boundaryNotes.push({
      code: 'BELOW_TERM_MIN',
      hi: `₹1.40 लाख से कम परियोजना लागत (${formatINR(rawProjectCost)}) के लिए माइक्रो फाइनेंस योजना लागू होती है (ब्याज कम है: 6.5%)।`,
      gu: `₹1.40 લાખથી ઓછા પ્રોજેક્ટ ખર્ચ (${formatINR(rawProjectCost)}) માટે માઈક્રો ફાઈનાન્સ યોજના લાગુ પડે છે (વ્યાજ ઓછું છે: 6.5%).`,
      en: `Project cost (${formatINR(rawProjectCost)}) is below ₹1.40 lakh, so Micro Finance Scheme applies (lower 6.5% p.a. interest).`,
    });
  }

  let projectCost = rawProjectCost;
  let potentialLoan = Math.min(roundRupee(projectCost * scheme.fundingPercentage), scheme.maxLoanAmount);
  let effectiveMargin = inputMargin > 0 ? inputMargin : roundRupee(projectCost - potentialLoan);
  let excessMargin = 0;

  // Apply exact scheme project cost ceiling
  if (scheme.code === 'MICRO_FINANCE' && projectCost > micro.maxProjectCost) {
    projectCost = micro.maxProjectCost;
    potentialLoan = Math.min(roundRupee(projectCost * 0.90), micro.maxLoanAmount);
  }

  if (scheme.code === 'TERM_LOAN' && projectCost > term.maxProjectCost) {
    projectCost = term.maxProjectCost;
    potentialLoan = term.maxLoanAmount;
    const minRequiredMargin = projectCost - potentialLoan; // 5,00,000
    excessMargin = Math.max(0, inputMargin - minRequiredMargin);
    effectiveMargin = minRequiredMargin;
    boundaryNotes.push({
      code: 'TERM_MAX_CAP',
      hi: `टर्म लोन योजना में अधिकतम परियोजना लागत ₹50 लाख और अधिकतम लोन ₹45 लाख है। आपके अतिरिक्त ${formatINR(excessMargin)} को कार्यशील पूंजी (Working Capital) या अतिरिक्त सुरक्षा में रखा जा सकता है।`,
      gu: `ટર્મ લોન યોજનામાં મહત્તમ પ્રોજેક્ટ ખર્ચ ₹50 લાખ અને મહત્તમ લોન ₹45 લાખ છે. તમારા વધારાના ${formatINR(excessMargin)} કાર્યશીલ મૂડી તરીકે રાખી શકાય છે.`,
      en: `Term Loan caps project cost at ₹50 lakh and loan at ₹45 lakh. Your excess margin of ${formatINR(excessMargin)} can serve as extra working capital or equity buffer.`,
    });
  } else {
    // Check Micro Finance ₹1.25L loan cap vs 90% of ₹1.40L (₹1.26L)
    const ninetyPct = roundRupee(projectCost * scheme.fundingPercentage);
    if (scheme.code === 'MICRO_FINANCE' && ninetyPct > micro.maxLoanAmount) {
      potentialLoan = micro.maxLoanAmount;
      effectiveMargin = projectCost - potentialLoan;
      boundaryNotes.push({
        code: 'MICRO_LOAN_CAP_125K',
        hi: `ध्यान दें: ${formatINR(projectCost)} का 90% हिस्सा ${formatINR(ninetyPct)} होता है, लेकिन माइक्रो फाइनेंस में अधिकतम लोन सीमा ₹1,25,000 है। इसलिए शेष ${formatINR(effectiveMargin)} स्वयं का योगदान रहेगा।`,
        gu: `નોંધ: ${formatINR(projectCost)} ના 90% ${formatINR(ninetyPct)} થાય છે, પરંતુ માઈક્રો ફાઈનાન્સમાં મહત્તમ લોન મર્યાદા ₹1,25,000 છે. તેથી બાકીના ${formatINR(effectiveMargin)} પોતાનું યોગદાન રહેશે.`,
        en: `Boundary rule: 90% of ${formatINR(projectCost)} is ${formatINR(ninetyPct)}, but Micro Finance caps the loan at ₹1,25,000. Your effective margin contribution becomes ${formatINR(effectiveMargin)}.`,
      });
    } else {
      // Standard case
      effectiveMargin = roundRupee(projectCost - potentialLoan);
    }
  }

  if (atExactBoundary140k) {
    boundaryNotes.push({
      code: 'EXACT_140K_BOUNDARY',
      hi: '₹1.40 लाख की सीमा पर दोनों योजनाएं उपलब्ध हैं! माइक्रो फाइनेंस में ब्याज कम है (6.5%, 3 साल, अधिकतम लोन ₹1.25 लाख), जबकि टर्म लोन में अवधि लंबी है (8%, 7 साल, लोन ₹1.26 लाख)।',
      gu: '₹1.40 લાખની સીમા પર બંને યોજનાઓ ઉપલબ્ધ છે! માઈક્રો ફાઈનાન્સમાં વ્યાજ ઓછું છે (6.5%, 3 વર્ષ, મહત્તમ લોન ₹1.25 લાખ), જ્યારે ટર્મ લોનમાં મુદત લાંબી છે (8%, 7 વર્ષ, લોન ₹1.26 લાખ).',
      en: 'Exact ₹1.40 lakh boundary! Both schemes apply: Micro Finance offers lower interest (6.5%, 3 yrs, loan capped at ₹1.25L), while Term Loan offers a longer tenure (8%, 7 yrs, full 90% loan of ₹1.26L).',
    });
  }

  const fundingPctActual = projectCost > 0 ? round2((potentialLoan / projectCost) * 100) : 0;
  const marginPctActual = projectCost > 0 ? round2((effectiveMargin / projectCost) * 100) : 0;

  const schedData = buildSchedule(
    potentialLoan,
    scheme.annualInterestRate,
    scheme.tenureYears,
    scheme.moratoriumMonths,
    mode
  );

  // Alternative scheme comparison when at exact ₹1.40L boundary
  let alternativeSchemeComparison: LoanCalculationResult['alternativeSchemeComparison'] | undefined;
  if (atExactBoundary140k) {
    const alt = scheme.code === 'MICRO_FINANCE' ? term : micro;
    const altLoan = Math.min(roundRupee(140000 * alt.fundingPercentage), alt.maxLoanAmount);
    const altSched = buildSchedule(altLoan, alt.annualInterestRate, alt.tenureYears, alt.moratoriumMonths, mode);
    alternativeSchemeComparison = {
      code: alt.code,
      name: alt.name,
      projectCost: 140000,
      loanAmount: altLoan,
      effectiveMargin: 140000 - altLoan,
      annualInterestRate: alt.annualInterestRate,
      tenureYears: alt.tenureYears,
      moratoriumMonths: alt.moratoriumMonths,
      estimatedQuarterlyInstallment: altSched.quarterlyInstallment,
    };
  }

  const explanations = {
    level1Simple: {
      hi: `आपके ${formatINR(effectiveMargin)} योगदान के साथ आप लगभग ${formatINR(projectCost)} के व्यवसाय की योजना बना सकते हैं, जिसमें संभावित लोन ${formatINR(potentialLoan)} हो सकता है।`,
      gu: `તમારા ${formatINR(effectiveMargin)} યોગદાન સાથે તમે અંદાજે ${formatINR(projectCost)} ના વ્યવસાયની યોજના બનાવી શકો છો, જેમાં સંભવિત લોન ${formatINR(potentialLoan)} હોઈ શકે છે.`,
      en: `With ${formatINR(effectiveMargin)} of your own money, you can plan a business project of about ${formatINR(projectCost)} with an indicative loan of ${formatINR(potentialLoan)}.`,
    },
    level2How: {
      hi: `90:10 मॉडल में कुल परियोजना लागत = योगदान ÷ 0.10 (${formatINR(inputMargin)} ÷ 0.10 = ${formatINR(rawProjectCost)})। इसके अनुसार ${scheme.name.hi} लागू होती है (ब्याज ${scheme.annualInterestRate}%, अवधि ${scheme.tenureYears} वर्ष, मोरेटोरियम ${scheme.moratoriumMonths} माह)।`,
      gu: `90:10 મોડલમાં કુલ પ્રોજેક્ટ ખર્ચ = યોગદાન ÷ 0.10 (${formatINR(inputMargin)} ÷ 0.10 = ${formatINR(rawProjectCost)}). તેના મુજબ ${scheme.name.gu} લાગુ પડે છે (વ્યાજ ${scheme.annualInterestRate}%, મુદત ${scheme.tenureYears} વર્ષ, મોરેટોરિયમ ${scheme.moratoriumMonths} મહિના).`,
      en: `Under the 90:10 rule, Project Cost = Margin ÷ 0.10 (${formatINR(inputMargin)} ÷ 0.10 = ${formatINR(rawProjectCost)}). ${scheme.name.en} applies (${scheme.annualInterestRate}% p.a., ${scheme.tenureYears} yrs, ${scheme.moratoriumMonths}-month moratorium).`,
    },
    level3Details: {
      hi: `परियोजना लागत: ${formatINR(projectCost)} | स्वयं का योगदान: ${formatINR(effectiveMargin)} (${marginPctActual}%) | संभावित लोन: ${formatINR(potentialLoan)} (${fundingPctActual}%) | अनुमानित तिमाही किस्त (मोरेटोरियम के बाद): ${formatINR(schedData.quarterlyInstallment)} | मोरेटोरियम अवधि का ब्याज: ${formatINR(schedData.moratoriumInterestEstimate)} | कुल ब्याज अनुमान: ${formatINR(schedData.totalInterestIncludingMoratorium)} | कुल पुनर्भुगतान अनुमान: ${formatINR(schedData.totalRepayment)}।`,
      gu: `પ્રોજેક્ટ ખર્ચ: ${formatINR(projectCost)} | પોતાનું યોગદાન: ${formatINR(effectiveMargin)} (${marginPctActual}%) | સંભવિત લોન: ${formatINR(potentialLoan)} (${fundingPctActual}%) | અંદાજિત ત્રિમાસિક હપ્તો: ${formatINR(schedData.quarterlyInstallment)} | મોરેટોરિયમ વ્યાજ: ${formatINR(schedData.moratoriumInterestEstimate)} | કુલ વ્યાજ અંદાજ: ${formatINR(schedData.totalInterestIncludingMoratorium)} | કુલ ચુકવણી અંદાજ: ${formatINR(schedData.totalRepayment)}.`,
      en: `Project Cost: ${formatINR(projectCost)} | Margin: ${formatINR(effectiveMargin)} (${marginPctActual}%) | Indicative Loan: ${formatINR(potentialLoan)} (${fundingPctActual}%) | Quarterly EMI (post-moratorium): ${formatINR(schedData.quarterlyInstallment)} | Moratorium Interest: ${formatINR(schedData.moratoriumInterestEstimate)} | Total Interest Estimate: ${formatINR(schedData.totalInterestIncludingMoratorium)} | Total Repayment Estimate: ${formatINR(schedData.totalRepayment)}.`,
    },
  };

  const disclaimer = {
    hi: 'यह गणना केवल मार्गदर्शन के लिए है। यह किसी भी सरकारी एजेंसी या बैंक से लोन स्वीकृति की गारंटी नहीं है। अंतिम शर्तें, ब्याज दर और मोरेटोरियम नियम संबंधित बैंक/एजेंसी द्वारा तय किए जाते हैं।',
    gu: 'આ ગણતરી માત્ર માર્ગદર્શન માટે છે. તે કોઈપણ સરકારી એજન્સી કે બેંકમાંથી લોન મંજૂરીની ગેરંટી નથી. અંતિમ શરતો અને વ્યાજ દર સંબંધિત બેંક/એજન્સી દ્વારા નક્કી થાય છે.',
    en: 'These calculations are indicative only and do not guarantee loan approval from any bank or government agency. Final eligibility, interest terms and moratorium rules are determined by the lending institution.',
  };

  let additionalCapitalRequired = 0;
  if (scheme.code === 'MICRO_FINANCE' && rawProjectCost * 0.9 > micro.maxLoanAmount && rawProjectCost <= micro.maxProjectCost) {
    additionalCapitalRequired = Math.max(0, roundRupee(rawProjectCost * 0.9 - micro.maxLoanAmount));
  } else if (scheme.code === 'TERM_LOAN' && rawProjectCost > term.maxProjectCost) {
    additionalCapitalRequired = Math.max(0, roundRupee(rawProjectCost - term.maxProjectCost - excessMargin));
  }

  const schemeSelectionReason =
    scheme.code === 'MICRO_FINANCE'
      ? {
          en: `Selected Micro Finance Scheme because project cost (${formatINR(projectCost)}) is within ₹1.40 lakh (6.5% p.a., 3 yrs, 3-month moratorium, max loan ₹1.25 lakh).`,
          hi: `माइक्रो फाइनेंस योजना चुनी गई क्योंकि परियोजना लागत (${formatINR(projectCost)}) ₹1.40 लाख तक है (6.5% वार्षिक, 3 वर्ष, 3 माह छूट, अधिकतम लोन ₹1.25 लाख)।`,
          gu: `માઈક્રો ફાઈનાન્સ યોજના પસંદ કરાઈ કારણ કે પ્રોજેક્ટ ખર્ચ (${formatINR(projectCost)}) ₹1.40 લાખ સુધી છે (6.5%, 3 વર્ષ, 3 મહિના છૂટ, મહત્તમ લોન ₹1.25 લાખ).`,
        }
      : {
          en: `Selected Term Loan Scheme because project cost (${formatINR(projectCost)}) is between ₹1.40 lakh and ₹50 lakh (8% p.a., 7 yrs, 6-month moratorium, max loan ₹45 lakh).`,
          hi: `टर्म लोन योजना चुनी गई क्योंकि परियोजना लागत (${formatINR(projectCost)}) ₹1.40 लाख से ₹50 लाख के बीच है (8% वार्षिक, 7 वर्ष, 6 माह छूट, अधिकतम लोन ₹45 लाख)।`,
          gu: `ટર્મ લોન યોજના પસંદ કરાઈ કારણ કે પ્રોજેક્ટ ખર્ચ (${formatINR(projectCost)}) ₹1.40 લાખ થી ₹50 લાખ વચ્ચે છે (8%, 7 વર્ષ, 6 મહિના છૂટ, મહત્તમ લોન ₹45 લાખ).`,
        };

  return {
    inputMargin,
    rawProjectCost,
    rawPotentialLoan,
    projectCost,
    effectiveMargin,
    excessMargin,
    potentialLoan,
    fundingPctActual,
    marginPctActual,
    scheme,
    boundaryNotes,
    atExactBoundary140k,
    alternativeSchemeComparison,
    moratoriumInterestMode: mode,
    moratoriumInterestEstimate: schedData.moratoriumInterestEstimate,
    totalQuarters: schedData.totalQuarters,
    moratoriumQuarters: schedData.moratoriumQuarters,
    repaymentQuarters: schedData.repaymentQuarters,
    quarterlyInstallment: schedData.quarterlyInstallment,
    totalInterestRepaymentPhase: schedData.totalInterestRepaymentPhase,
    totalInterestIncludingMoratorium: schedData.totalInterestIncludingMoratorium,
    totalRepayment: schedData.totalRepayment,
    firstRepaymentDate: schedData.firstRepaymentDate,
    additionalCapitalRequired,
    schemeSelectionReason,
    explanations,
    disclaimer,
    schedule: schedData.schedule,
  };
}

export interface FeasibilityInput {
  dailyCustomers: number;
  sellingPrice: number;
  productCost: number;
  workingDaysPerMonth?: number;
  rent: number;
  electricity: number;
  transport: number;
  employees: number;
  otherExpenses: number;
  workingCapitalMonths?: number;
  monthlyLoanEmiReserve?: number;
}

export interface ScenarioMetrics {
  id: 'LOW' | 'NORMAL' | 'HIGH';
  demandMultiplier: number;
  label: { hi: string; gu: string; en: string };
  dailyCustomers: number;
  dailyRevenue: number;
  monthlyRevenue: number;
  monthlyProductCost: number;
  monthlyGrossProfit: number;
  monthlyFixedExpenses: number;
  monthlyTotalExpenses: number;
  monthlyOperatingProfit: number;
  profitMarginPct: number;
  isProfitable: boolean;
}

export interface FeasibilityResult {
  assumptions: {
    workingDaysPerMonth: number;
    workingCapitalMonths: number;
    unitGrossContribution: number;
    grossMarginPct: number;
  };
  normal: ScenarioMetrics;
  scenarios: ScenarioMetrics[];
  breakEvenCustomersPerDay: number | null;
  breakEvenMonthlyRevenue: number | null;
  recommendedWorkingCapital: number;
  monthlyOperatingCashOutflow: number;
  monthlyCashBufferAfterEmi: number;
  explanations: {
    level1Simple: { hi: string; gu: string; en: string };
    level2How: { hi: string; gu: string; en: string };
    level3Details: { hi: string; gu: string; en: string };
  };
}

function buildScenario(
  id: 'LOW' | 'NORMAL' | 'HIGH',
  mult: number,
  label: { hi: string; gu: string; en: string },
  input: FeasibilityInput,
  days: number,
  fixedTotal: number
): ScenarioMetrics {
  const customers = Math.max(0, Math.round(input.dailyCustomers * mult * 10) / 10);
  const dailyRevenue = round2(customers * input.sellingPrice);
  const monthlyRevenue = round2(dailyRevenue * days);
  const monthlyProductCost = round2(customers * input.productCost * days);
  const monthlyGrossProfit = round2(monthlyRevenue - monthlyProductCost);
  const monthlyTotalExpenses = round2(monthlyProductCost + fixedTotal);
  const monthlyOperatingProfit = round2(monthlyRevenue - monthlyTotalExpenses);
  const profitMarginPct = monthlyRevenue > 0 ? round2((monthlyOperatingProfit / monthlyRevenue) * 100) : 0;

  return {
    id,
    demandMultiplier: mult,
    label,
    dailyCustomers: customers,
    dailyRevenue,
    monthlyRevenue,
    monthlyProductCost,
    monthlyGrossProfit,
    monthlyFixedExpenses: round2(fixedTotal),
    monthlyTotalExpenses,
    monthlyOperatingProfit,
    profitMarginPct,
    isProfitable: monthlyOperatingProfit >= 0,
  };
}

export function calculateFeasibility(input: FeasibilityInput): FeasibilityResult {
  const days = Math.min(31, Math.max(1, Number(input.workingDaysPerMonth) || 26));
  const wcMonths = Math.min(6, Math.max(0.5, Number(input.workingCapitalMonths) || 2));
  const fixedTotal = round2(
    Math.max(0, input.rent) +
      Math.max(0, input.electricity) +
      Math.max(0, input.transport) +
      Math.max(0, input.employees) +
      Math.max(0, input.otherExpenses)
  );

  const unitContribution = round2(input.sellingPrice - input.productCost);
  const grossMarginPct = input.sellingPrice > 0 ? round2((unitContribution / input.sellingPrice) * 100) : 0;

  const low = buildScenario('LOW', 0.7, { hi: 'कम मांग (70%)', gu: 'ઓછી માંગ (70%)', en: 'Low Demand (70%)' }, input, days, fixedTotal);
  const normal = buildScenario('NORMAL', 1.0, { hi: 'सामान्य मांग (100%)', gu: 'સામાન્ય માંગ (100%)', en: 'Normal Demand (100%)' }, input, days, fixedTotal);
  const high = buildScenario('HIGH', 1.3, { hi: 'अधिक मांग (130%)', gu: 'વધુ માંગ (130%)', en: 'High Demand (130%)' }, input, days, fixedTotal);

  let breakEvenCustomersPerDay: number | null = null;
  let breakEvenMonthlyRevenue: number | null = null;
  if (unitContribution > 0) {
    breakEvenCustomersPerDay = round2(fixedTotal / (unitContribution * days));
    breakEvenMonthlyRevenue = round2(breakEvenCustomersPerDay * input.sellingPrice * days);
  }

  const monthlyOperatingCashOutflow = normal.monthlyTotalExpenses;
  const recommendedWorkingCapital = roundRupee(monthlyOperatingCashOutflow * wcMonths);
  const monthlyLoanEmiReserve = Math.max(0, Number(input.monthlyLoanEmiReserve) || 0);
  const monthlyCashBufferAfterEmi = round2(normal.monthlyOperatingProfit - monthlyLoanEmiReserve);

  const statusTextHi = normal.isProfitable
    ? `सामान्य मांग में आपका अनुमानित मासिक परिचालन लाभ ${formatINR(normal.monthlyOperatingProfit)} है (कोई गारंटीकृत आय नहीं)।`
    : `सामान्य मांग में लगभग ${formatINR(Math.abs(normal.monthlyOperatingProfit))} का मासिक घाटा दिख रहा है — बिक्री मूल्य या ग्राहक संख्या बढ़ाने पर विचार करें।`;

  const statusTextGu = normal.isProfitable
    ? `સામાન્ય માંગમાં તમારો અંદાજિત માસિક નફો ${formatINR(normal.monthlyOperatingProfit)} છે (આ ગેરંટીકૃત આવક નથી).`
    : `સામાન્ય માંગમાં અંદાજે ${formatINR(Math.abs(normal.monthlyOperatingProfit))} ની માસિક ખોટ દેખાય છે — વેચાણ કિંમત કે ગ્રાહકો વધારવાનો વિચાર કરો.`;

  const statusTextEn = normal.isProfitable
    ? `Under normal demand, estimated monthly operating profit is ${formatINR(normal.monthlyOperatingProfit)} (not guaranteed income).`
    : `Under normal demand, an estimated monthly loss of ${formatINR(Math.abs(normal.monthlyOperatingProfit))} is projected — review pricing or daily customers.`;

  return {
    assumptions: {
      workingDaysPerMonth: days,
      workingCapitalMonths: wcMonths,
      unitGrossContribution: unitContribution,
      grossMarginPct,
    },
    normal,
    scenarios: [low, normal, high],
    breakEvenCustomersPerDay,
    breakEvenMonthlyRevenue,
    recommendedWorkingCapital,
    monthlyOperatingCashOutflow,
    monthlyCashBufferAfterEmi,
    explanations: {
      level1Simple: { hi: statusTextHi, gu: statusTextGu, en: statusTextEn },
      level2How: {
        hi: `मासिक बिक्री (${formatINR(normal.monthlyRevenue)}) − माल की लागत (${formatINR(normal.monthlyProductCost)}) − निश्चित खर्च (${formatINR(fixedTotal)}) = ${formatINR(normal.monthlyOperatingProfit)}। यह अनुमान ${days} कार्यदिवस प्रति माह पर आधारित है।`,
        gu: `માસિક વેચાણ (${formatINR(normal.monthlyRevenue)}) − માલની કિંમત (${formatINR(normal.monthlyProductCost)}) − નિશ્ચિત ખર્ચ (${formatINR(fixedTotal)}) = ${formatINR(normal.monthlyOperatingProfit)}. આ અંદાજ ${days} કામકાજના દિવસો પર આધારિત છે.`,
        en: `Monthly Revenue (${formatINR(normal.monthlyRevenue)}) − Product Cost (${formatINR(normal.monthlyProductCost)}) − Fixed Opex (${formatINR(fixedTotal)}) = ${formatINR(normal.monthlyOperatingProfit)}. Based on ${days} operating days/month.`,
      },
      level3Details: {
        hi: `प्रति ग्राहक सकल लाभ: ${formatINR(unitContribution)} (${grossMarginPct}%) | ब्रेक-ईवन: ${breakEvenCustomersPerDay !== null ? `${breakEvenCustomersPerDay} ग्राहक/दिन (${formatINR(breakEvenMonthlyRevenue || 0)}/माह)` : 'संभव नहीं (विक्रय मूल्य लागत से कम है)'} | अनुशंसित कार्यशील पूंजी (${wcMonths} माह): ${formatINR(recommendedWorkingCapital)}।`,
        gu: `પ્રતિ ગ્રાહક કુલ નફો: ${formatINR(unitContribution)} (${grossMarginPct}%) | બ્રેક-ઈવન: ${breakEvenCustomersPerDay !== null ? `${breakEvenCustomersPerDay} ગ્રાહક/દિવસ (${formatINR(breakEvenMonthlyRevenue || 0)}/મહિનો)` : 'શક્ય નથી (વેચાણ કિંમત ખર્ચથી ઓછી છે)'} | સૂચિત કાર્યશીલ મૂડી (${wcMonths} મહિના): ${formatINR(recommendedWorkingCapital)}.`,
        en: `Gross contribution/customer: ${formatINR(unitContribution)} (${grossMarginPct}%) | Break-even: ${breakEvenCustomersPerDay !== null ? `${breakEvenCustomersPerDay} customers/day (${formatINR(breakEvenMonthlyRevenue || 0)}/month)` : 'Unreachable (selling price ≤ unit cost)'} | Recommended working capital (${wcMonths} months): ${formatINR(recommendedWorkingCapital)}.`,
      },
    },
  };
}

export function buildMonthlyCashFlowProjection(
  monthlyRevenue: number,
  monthlyOperatingExpenses: number,
  quarterlyInstallment: number,
  moratoriumMonths: number,
  moratoriumInterestMonthlyEstimate: number,
  months = 12
) {
  const rows = [];
  let cumulativeCash = 0;
  for (let m = 1; m <= months; m++) {
    const inMoratorium = m <= moratoriumMonths;
    const isQuarterEnd = m % 3 === 0;
    const loanOutflow = inMoratorium
      ? round2(moratoriumInterestMonthlyEstimate)
      : isQuarterEnd
      ? round2(quarterlyInstallment)
      : 0;
    const totalOutflow = round2(monthlyOperatingExpenses + loanOutflow);
    const netCash = round2(monthlyRevenue - totalOutflow);
    cumulativeCash = round2(cumulativeCash + netCash);
    rows.push({
      month: m,
      label: `M${m}`,
      inMoratorium,
      inflow: round2(monthlyRevenue),
      operatingOutflow: round2(monthlyOperatingExpenses),
      loanOutflow,
      totalOutflow,
      netCash,
      cumulativeCash,
    });
  }
  return rows;
}

export interface IntegratedRoadmapInput {
  availableMargin: number;
  dailyCustomers: number;
  sellingPrice: number;
  productCost: number;
  workingDaysPerMonth?: number;
  rent: number;
  electricity: number;
  transport: number;
  employees: number;
  otherExpenses: number;
  workingCapitalMonths?: number;
  equipmentCost?: number;
  rentDeposit?: number;
  initialStock?: number;
  singleBuyerRisk?: boolean;
  preferredScheme?: 'AUTO' | 'MICRO_FINANCE' | 'TERM_LOAN';
  moratoriumInterestMode?: MoratoriumInterestMode;
}

export interface FinancialWarningItem {
  code: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  hi: string;
  gu: string;
  en: string;
}

export function buildIntegratedFinancialRoadmap(input: IntegratedRoadmapInput) {
  const loan = calculateLoanDetails({
    availableMargin: input.availableMargin,
    preferredScheme: input.preferredScheme,
    moratoriumInterestMode: input.moratoriumInterestMode,
  });

  const feas = calculateFeasibility({
    dailyCustomers: input.dailyCustomers,
    sellingPrice: input.sellingPrice,
    productCost: input.productCost,
    workingDaysPerMonth: input.workingDaysPerMonth,
    rent: input.rent,
    electricity: input.electricity,
    transport: input.transport,
    employees: input.employees,
    otherExpenses: input.otherExpenses,
    workingCapitalMonths: input.workingCapitalMonths,
    monthlyLoanEmiReserve: loan.quarterlyInstallment / 3,
  });

  // Derive realistic initial allocation when user hasn't customized equipment/deposit/stock
  const projectCost = loan.projectCost;
  const equipmentCost = input.equipmentCost !== undefined ? Math.max(0, input.equipmentCost) : roundRupee(projectCost * 0.45);
  const rentDeposit = input.rentDeposit !== undefined ? Math.max(0, input.rentDeposit) : roundRupee(Math.max(0, input.rent) * 2);
  const workingCapital = feas.recommendedWorkingCapital;
  const initialStock =
    input.initialStock !== undefined
      ? Math.max(0, input.initialStock)
      : roundRupee(Math.max(0, projectCost - equipmentCost - rentDeposit - workingCapital));

  const totalSetupRequirement = roundRupee(equipmentCost + rentDeposit + initialStock + workingCapital);
  const totalAvailableFunds = roundRupee(loan.effectiveMargin + loan.potentialLoan);
  const cashReserve = roundRupee(Math.max(0, totalAvailableFunds - (equipmentCost + rentDeposit + initialStock)));

  const monthlyMoratInterest =
    loan.moratoriumQuarters > 0 ? loan.moratoriumInterestEstimate / (loan.moratoriumQuarters * 3) : 0;

  const monthlyTimeline = [];
  let cumulativeCash = cashReserve;
  for (let m = 1; m <= 12; m++) {
    const inMoratorium = m <= loan.scheme.moratoriumMonths;
    const isQuarterEnd = m % 3 === 0;
    const loanPayment = inMoratorium ? 0 : isQuarterEnd ? round2(loan.quarterlyInstallment) : 0;
    const moratoriumInterest =
      inMoratorium && loan.moratoriumInterestMode === 'ACCRUED_SEPARATELY' ? round2(monthlyMoratInterest) : 0;
    const revenue = feas.normal.monthlyRevenue;
    const productExpenses = feas.normal.monthlyProductCost;
    const operatingExpenses = feas.normal.monthlyFixedExpenses;
    const netCashFlow = round2(revenue - productExpenses - operatingExpenses - loanPayment - moratoriumInterest);
    cumulativeCash = round2(cumulativeCash + netCashFlow);
    monthlyTimeline.push({
      month: m,
      label: `M${m}`,
      inMoratorium,
      revenue,
      productExpenses,
      operatingExpenses,
      loanPayment,
      moratoriumInterest,
      netCashFlow,
      cumulativeCash,
    });
  }

  // 8 Automatic Multilingual Financial Warnings
  const warnings: FinancialWarningItem[] = [];
  const fixedShare = feas.normal.monthlyRevenue > 0 ? feas.normal.monthlyFixedExpenses / feas.normal.monthlyRevenue : 1;

  if (input.sellingPrice <= input.productCost) {
    warnings.push({
      code: 'SELLING_BELOW_COST',
      severity: 'HIGH',
      en: 'Selling price is equal to or below product cost — every sale loses money.',
      hi: 'बिक्री मूल्य सामान की लागत से कम या बराबर है — हर बिक्री पर घाटा होगा।',
      gu: 'વેચાણ ભાવ માલની કિંમત કરતા ઓછો અથવા સમાન છે — દરેક વેચાણમાં ખોટ થશે.',
    });
  }
  if (cashReserve < workingCapital * 0.6 && projectCost > 0) {
    warnings.push({
      code: 'INSUFFICIENT_WORKING_CAPITAL',
      severity: 'HIGH',
      en: `Cash reserve (${formatINR(cashReserve)}) is below recommended working capital (${formatINR(workingCapital)}).`,
      hi: `हाथ में नकद राशि (${formatINR(cashReserve)}) अनुशंसित कार्यशील पूंजी (${formatINR(workingCapital)}) से कम है।`,
      gu: `હાથ પરની રોકડ (${formatINR(cashReserve)}) જરૂરી કાર્યશીલ મૂડી (${formatINR(workingCapital)}) કરતા ઓછી છે.`,
    });
  }
  if (fixedShare > 0.45 && feas.normal.monthlyRevenue > 0) {
    warnings.push({
      code: 'HIGH_FIXED_COST',
      severity: 'MEDIUM',
      en: `Fixed monthly costs consume ${Math.round(fixedShare * 100)}% of revenue — try reducing rent or staff costs.`,
      hi: `निश्चित मासिक खर्च बिक्री का ${Math.round(fixedShare * 100)}% है — किराया या वेतन खर्च कम करने पर विचार करें।`,
      gu: `નિશ્ચિત માસિક ખર્ચ આવકના ${Math.round(fixedShare * 100)}% છે — ભાડું કે અન્ય ખર્ચ ઘટાડવાનો વિચાર કરો.`,
    });
  }
  if (feas.normal.monthlyOperatingProfit < 0) {
    warnings.push({
      code: 'NEGATIVE_CASH_FLOW',
      severity: 'HIGH',
      en: `Projected monthly operating profit is negative (${formatINR(feas.normal.monthlyOperatingProfit)}).`,
      hi: `अनुमानित मासिक परिचालन लाभ घाटे में है (${formatINR(feas.normal.monthlyOperatingProfit)})।`,
      gu: `અંદાજિત માસિક નફો ખોટમાં છે (${formatINR(feas.normal.monthlyOperatingProfit)}).`,
    });
  }
  if (feas.normal.monthlyOperatingProfit < loan.quarterlyInstallment / 3 && loan.potentialLoan > 0) {
    warnings.push({
      code: 'EMI_SHORTFALL',
      severity: 'HIGH',
      en: `Monthly operating profit (${formatINR(feas.normal.monthlyOperatingProfit)}) may not comfortably cover monthly EMI reserve (${formatINR(loan.quarterlyInstallment / 3)}).`,
      hi: `अनुमानित मुनाफा (${formatINR(feas.normal.monthlyOperatingProfit)}) मासिक किस्त बचत (${formatINR(loan.quarterlyInstallment / 3)}) के लिए कम पड़ सकता है।`,
      gu: `અંદાજિત નફો (${formatINR(feas.normal.monthlyOperatingProfit)}) માસિક હપ્તા બચત (${formatINR(loan.quarterlyInstallment / 3)}) માટે ઓછો પડી શકે.`,
    });
  }
  if (input.singleBuyerRisk) {
    warnings.push({
      code: 'SINGLE_BUYER_DEPENDENCY',
      severity: 'MEDIUM',
      en: 'Avoid relying on a single buyer/wholesaler — diversify across at least 3–4 buyers.',
      hi: 'एक ही खरीदार या थोक व्यापारी पर निर्भर न रहें — कम से कम 3–4 ग्राहक/खरीदार रखें।',
      gu: 'એક જ ખરીદનાર પર નિર્ભર ન રહો — ઓછામાં ઓછા 3–4 ખરીદનારા રાખો.',
    });
  }
  if (feas.breakEvenCustomersPerDay !== null && input.dailyCustomers > 0 && feas.breakEvenCustomersPerDay > input.dailyCustomers * 0.75) {
    warnings.push({
      code: 'HIGH_BREAKEVEN',
      severity: 'MEDIUM',
      en: `Break-even requires ${feas.breakEvenCustomersPerDay} customers/day (>75% of your expected ${input.dailyCustomers}/day).`,
      hi: `ब्रेक-ईवन के लिए ${feas.breakEvenCustomersPerDay} ग्राहक/दिन चाहिए (जो आपके लक्ष्य का 75% से अधिक है)।`,
      gu: `બ્રેક-ઈવન માટે ${feas.breakEvenCustomersPerDay} ગ્રાહક/દિવસ જરૂરી છે (લક્ષ્યના 75% થી વધુ).`,
    });
  }
  if (totalAvailableFunds < totalSetupRequirement * 0.9 && projectCost > 0) {
    warnings.push({
      code: 'INSUFFICIENT_INITIAL_CAPITAL',
      severity: 'HIGH',
      en: `Initial setup + working capital (${formatINR(totalSetupRequirement)}) exceeds available margin + loan (${formatINR(totalAvailableFunds)}).`,
      hi: `शुरुआती खर्च + कार्यशील पूंजी (${formatINR(totalSetupRequirement)}) उपलब्ध पूंजी + लोन (${formatINR(totalAvailableFunds)}) से अधिक है।`,
      gu: `શરૂઆતી ખર્ચ + કાર્યશીલ મૂડી (${formatINR(totalSetupRequirement)}) ઉપલબ્ધ મૂડી + લોન (${formatINR(totalAvailableFunds)}) કરતા વધુ છે.`,
    });
  }

  // Clear Decision Summary
  const highWarnings = warnings.filter((w) => w.severity === 'HIGH').length;
  let decisionStatus: 'FEASIBLE' | 'FEASIBLE_WITH_ADJUSTMENTS' | 'FINANCIALLY_RISKY' | 'INSUFFICIENT_INFO';
  let decisionSummary: { en: string; hi: string; gu: string };

  if (input.availableMargin <= 0 || input.dailyCustomers <= 0 || input.sellingPrice <= 0) {
    decisionStatus = 'INSUFFICIENT_INFO';
    decisionSummary = {
      en: 'Insufficient information — enter margin capital, expected daily customers and selling price.',
      hi: 'अधूरी जानकारी — कृपया अपना योगदान, रोज़ के ग्राहक और बिक्री मूल्य दर्ज करें।',
      gu: 'અધૂરી માહિતી — કૃપા કરીને માર્જિન, રોજના ગ્રાહક અને વેચાણ ભાવ દાખલ કરો.',
    };
  } else if (highWarnings >= 2 || feas.normal.monthlyOperatingProfit < 0) {
    decisionStatus = 'FINANCIALLY_RISKY';
    decisionSummary = {
      en: 'Financially risky under current assumptions — improve pricing, customer count, or reduce fixed costs before borrowing.',
      hi: 'वर्तमान अनुमानों के अनुसार जोखिम भरा — लोन लेने से पहले दाम, ग्राहक संख्या या खर्च सुधारें।',
      gu: 'હાલના અંદાજ મુજબ જોખમી — લોન લેતા પહેલાં ભાવ, ગ્રાહકો કે ખર્ચ સુધારો.',
    };
  } else if (warnings.length > 0) {
    decisionStatus = 'FEASIBLE_WITH_ADJUSTMENTS';
    decisionSummary = {
      en: 'Feasible with adjustments — address the highlighted warnings and keep working capital buffer.',
      hi: 'कुछ सुधार के साथ व्यावहारिक — नीचे दी गई चेतावनियाँ सुधारें और कार्यशील पूंजी सुरक्षित रखें।',
      gu: 'થોડા સુધારા સાથે યોગ્ય — આપેલી ચેતવણીઓ સુધારો અને કાર્યશીલ મૂડી જાળવો.',
    };
  } else {
    decisionStatus = 'FEASIBLE';
    decisionSummary = {
      en: 'Financially feasible under stated assumptions (indicative — not a guarantee of loan approval or profit).',
      hi: 'दिए गए अनुमानों में वित्तीय रूप से व्यावहारिक (केवल अनुमान — लोन या मुनाफे की गारंटी नहीं)।',
      gu: 'આપેલ અંદાજ મુજબ નાણાકીય રીતે યોગ્ય (માત્ર અંદાજ — લોન કે નફાની ગેરંટી નથી).',
    };
  }

  return {
    summary: {
      projectCost: loan.projectCost,
      availableCapital: loan.inputMargin,
      potentialLoan: loan.potentialLoan,
      ownContribution: loan.effectiveMargin,
      equipmentCost,
      rentDeposit,
      initialStock,
      workingCapital,
      monthlyOperatingExpenses: feas.normal.monthlyTotalExpenses,
      monthlySales: feas.normal.monthlyRevenue,
      grossProfit: feas.normal.monthlyGrossProfit,
      operatingProfit: feas.normal.monthlyOperatingProfit,
      breakEvenCustomersPerDay: feas.breakEvenCustomersPerDay,
      quarterlyInstallment: loan.quarterlyInstallment,
      moratoriumInterest: loan.moratoriumInterestEstimate,
      monthlyCashFlowAfterEmi: feas.monthlyCashBufferAfterEmi,
      cashReserve,
    },
    loan,
    feasibility: feas,
    warnings,
    decisionStatus,
    decisionSummary,
    monthlyTimeline,
  };
}
