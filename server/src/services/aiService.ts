import { AiProviderType, env } from '../config/env.js';
import { LOAN_SCHEMES } from '../data/seedData.js';
import { BusinessPlanRecord, Language } from '../types/domain.js';
import { calculateFeasibility, calculateLoanDetails, formatINR } from './financeEngine.js';
import { generateGramSathiReply, GramSathiFeasibilitySnapshot, GramSathiCapitalSplit, GramSathiUnderstanding } from './gramsathiEngine.js';

export interface AiHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiPlanContext extends Partial<BusinessPlanRecord> {
  dailyCustomers?: number;
  sellingPrice?: number;
  productCost?: number;
  rent?: number;
  electricity?: number;
  transport?: number;
  employees?: number;
  otherExpenses?: number;
  observedCompetitorsCount?: number | null;
  observedHouseholds?: number | null;
  radiusKm?: number;
  topRecommendationsSummary?: string;
}

interface AiChatInput {
  message: string;
  language: Language;
  history?: AiHistoryMessage[];
  planContext?: AiPlanContext | null;
}

export interface AiChatResponse {
  reply: string;
  speechText?: string;
  source: 'hosted_oss_llm' | 'gramsathi_ai';
  provider: AiProviderType | 'gramsathi-ai';
  model: string;
  disclaimer: string;
  suggestedFollowUps: string[];
  intent?: string;
  understood?: GramSathiUnderstanding;
  capitalSplit?: GramSathiCapitalSplit;
  feasibilityReport?: GramSathiFeasibilitySnapshot;
}

export class AiServiceError extends Error {
  status: number;
  code: 'AI_KEY_MISSING' | 'AI_AUTH_ERROR' | 'AI_RATE_LIMIT' | 'AI_TIMEOUT' | 'AI_PROVIDER_ERROR';

  constructor(status: number, code: AiServiceError['code'], message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const PROVIDER_ENDPOINTS: Record<AiProviderType, string> = {
  huggingface: 'https://router.huggingface.co/v1/chat/completions',
  together: 'https://api.together.xyz/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  'openai-compatible': '',
};

export function getAiEndpoint(): string {
  if (env.aiBaseUrl) return env.aiBaseUrl;
  return PROVIDER_ENDPOINTS[env.aiProvider] || PROVIDER_ENDPOINTS.huggingface;
}

export function getAiStatus() {
  return {
    configured: Boolean(env.aiApiKey),
    provider: env.aiApiKey ? env.aiProvider : 'gramsathi-ai',
    model: env.aiApiKey ? env.aiModel : 'GramSathi AI v3 (100% Offline)',
    endpoint: env.aiApiKey && getAiEndpoint() ? getAiEndpoint().replace(/\/chat\/completions$/, '') : 'gramsathi-ai-offline',
    localRuleGuideAvailable: true,
    note: env.aiApiKey
      ? `Hosted open-source model active (${env.aiModel} via ${env.aiProvider})`
      : 'GramSathi AI v3 active (100% offline semantic Q&A, English/Hindi/Gujarati) — zero API key or internet required.',
  };
}

const getFollowUps = (language: Language): [string, string] => {
  if (language === 'gu') {
    return [
      '₹50,000 માં હું મારા ગામમાં કયો વ્યવસાય શરૂ કરી શકું?',
      'માઈક્રો ફાઈનાન્સ અને ટર્મ લોનમાં શું તફાવત છે?',
    ];
  }
  if (language === 'en') {
    return [
      'I have ₹50,000. Which business can I start in my village?',
      'Difference between Micro Finance and Term Loan?',
    ];
  }
  return [
    'मेरे पास ₹50,000 हैं। गाँव में कौन सा व्यवसाय शुरू करूँ?',
    'माइक्रो फाइनेंस और टर्म लोन में क्या अंतर है?',
  ];
};

const getDisclaimer = (language: Language): string => {
  if (language === 'gu') {
    return 'આ સલાહ માત્ર માર્ગદર્શન માટે છે; બેંક લોન મંજૂરી કે નફાની ગેરંટી નથી.';
  }
  if (language === 'en') {
    return 'Guidance is indicative only; not a guarantee of loan approval or guaranteed income.';
  }
  return 'यह सलाह केवल मार्गदर्शन के लिए है; यह बैंक लोन स्वीकृति या पक्के मुनाफे की गारंटी नहीं है।';
};

const getErrorMessage = (code: AiServiceError['code'], language: Language): string => {
  const map: Record<AiServiceError['code'], Record<Language, string>> = {
    AI_KEY_MISSING: {
      en: `Hosted AI (${env.aiModel} via ${env.aiProvider}) is not configured yet. Add AI_API_KEY in server/.env and restart npm run dev. GramSathi AI works offline right away!`,
      hi: `होस्टेड ओपन-सोर्स AI (${env.aiModel} / ${env.aiProvider}) अभी सेटअप नहीं है। कृपया server/.env में AI_API_KEY जोड़ें। आप तुरंत ग्रामसाथी AI का उपयोग कर सकते हैं!`,
      gu: `હોસ્ટેડ ઓપન-સોર્સ AI (${env.aiModel} / ${env.aiProvider}) હજી સેટઅપ નથી. કૃપા કરીને server/.env માં AI_API_KEY ઉમેરો. તમે તરત જ ગ્રામસાથી AI વાપરી શકો છો!`,
    },
    AI_AUTH_ERROR: {
      en: `Authentication failed for ${env.aiProvider}. Please check AI_API_KEY and model access in server/.env.`,
      hi: `${env.aiProvider} के लिए आपकी AI_API_KEY अमान्य है। कृपया server/.env की जाँच करें।`,
      gu: `${env.aiProvider} માટે તમારી AI_API_KEY માન્ય નથી. કૃપા કરીને server/.env તપાસો.`,
    },
    AI_RATE_LIMIT: {
      en: 'AI provider rate limit reached. Please wait a moment and try again.',
      hi: 'AI सेवा की सीमा अभी पूरी हो गई है। कृपया थोड़ी देर बाद फिर प्रयास करें।',
      gu: 'AI સેવાની મર્યાદા અત્યારે પૂરી થઈ છે. કૃપા કરીને થોડી વાર પછી પ્રયાસ કરો.',
    },
    AI_TIMEOUT: {
      en: 'The hosted AI model took too long to respond. Please try again.',
      hi: 'AI मॉडल से जवाब आने में ज़्यादा समय लगा। कृपया दोबारा प्रयास करें।',
      gu: 'AI મોડલનો જવાબ આવવામાં વધુ સમય લાગ્યો. કૃપા કરીને ફરી પ્રયાસ કરો.',
    },
    AI_PROVIDER_ERROR: {
      en: 'Could not reach the hosted open-source AI provider right now. Try again or continue with GramSathi AI.',
      hi: 'अभी होस्टेड AI सेवा से संपर्क नहीं हो पाया। थोड़ी देर बाद कोशिश करें या ग्रामसाथी AI का उपयोग करें।',
      gu: 'અત્યારે હોસ્ટેડ AI સેવાનો સંપર્ક થઈ શક્યો નથી. ફરી પ્રયાસ કરો અથવા ગ્રામસાથી AI વાપરો.',
    },
  };
  return map[code][language];
};

function buildVerifiedNumericContext(planContext?: AiPlanContext | null): string {
  if (!planContext) return 'No active user plan context provided.';
  const lines: string[] = [];

  if (planContext.locationName) lines.push(`- General area (disclosed by user): ${planContext.locationName}`);
  if (planContext.radiusKm) lines.push(`- Market search radius: ${planContext.radiusKm} km (straight-line)`);
  if (planContext.selectedBusiness || planContext.businessType) {
    lines.push(`- Selected Business: ${planContext.selectedBusiness || planContext.businessType}`);
  }
  if (typeof planContext.hasSpace === 'boolean') {
    lines.push(`- Shop/Space Available: ${planContext.hasSpace ? 'Yes' : 'No / needs arrangement'}`);
  }
  if (planContext.observedHouseholds) {
    lines.push(`- User-observed nearby households: ${planContext.observedHouseholds} (USER_PROVIDED)`);
  }
  if (planContext.observedCompetitorsCount != null) {
    lines.push(`- User-observed nearby competitors: ${planContext.observedCompetitorsCount} (USER_PROVIDED)`);
  }
  if (planContext.topRecommendationsSummary) {
    lines.push(`- Independent Advisory Engine shortlist: ${planContext.topRecommendationsSummary}`);
  }

  // Always run deterministic backend math so the LLM explains verified results
  if (typeof planContext.availableMargin === 'number' && planContext.availableMargin > 0) {
    const loan = calculateLoanDetails({ availableMargin: planContext.availableMargin });
    lines.push(
      `- Backend Loan Engine (VERIFIED SCHEME RULES): Margin=${formatINR(loan.effectiveMargin)}, Project Cost=${formatINR(loan.projectCost)}, Potential Loan=${formatINR(loan.potentialLoan)}, Scheme=${loan.scheme.code} (${loan.scheme.annualInterestRate}% p.a., ${loan.scheme.tenureYears} yrs, ${loan.scheme.moratoriumMonths}-mo moratorium), Quarterly EMI=${formatINR(loan.quarterlyInstallment)}, Est. Moratorium Interest=${formatINR(loan.moratoriumInterestEstimate)}, Total Repayment=${formatINR(loan.totalRepayment)}.`
    );
    if (loan.boundaryNotes.length > 0) {
      lines.push(`- Boundary Conditions: ${loan.boundaryNotes.map((n) => n.en).join(' | ')}`);
    }
  }

  if (
    typeof planContext.dailyCustomers === 'number' &&
    typeof planContext.sellingPrice === 'number' &&
    typeof planContext.productCost === 'number'
  ) {
    const feas = calculateFeasibility({
      dailyCustomers: planContext.dailyCustomers,
      sellingPrice: planContext.sellingPrice,
      productCost: planContext.productCost,
      rent: Number(planContext.rent || 0),
      electricity: Number(planContext.electricity || 0),
      transport: Number(planContext.transport || 0),
      employees: Number(planContext.employees || 0),
      otherExpenses: Number(planContext.otherExpenses || 0),
    });
    lines.push(
      `- Backend Feasibility Engine (MODEL ESTIMATE): Daily Sales=${formatINR(feas.normal.dailyRevenue)}, Monthly Sales=${formatINR(feas.normal.monthlyRevenue)}, Monthly Expenses=${formatINR(feas.normal.monthlyTotalExpenses)}, Operating Profit/Loss=${formatINR(feas.normal.monthlyOperatingProfit)}, Break-Even Customers/Day=${feas.breakEvenCustomersPerDay ?? 'unreachable'}, Working Capital (2 mo)=${formatINR(feas.recommendedWorkingCapital)}.`
    );
  }

  return lines.length > 0 ? lines.join('\n') : 'No specific numbers entered yet.';
}

function buildSystemPrompt(language: Language, planContext?: AiPlanContext | null): string {
  const langLabel =
    language === 'hi'
      ? 'natural, simple everyday Hindi (Devanagari script — avoid unnecessary English jargon)'
      : language === 'gu'
      ? 'natural, grammatically accurate everyday Gujarati (Gujarati script — avoid unnecessary English jargon)'
      : 'clear, simple everyday English suitable for first-time rural Indian entrepreneurs';

  const rulesText = LOAN_SCHEMES.map(
    (s) =>
      `${s.code}: Project Cost ${formatINR(s.minProjectCost)} to ${formatINR(s.maxProjectCost)}, up to ${
        s.fundingPercentage * 100
      }% financing, Max Loan ${formatINR(s.maxLoanAmount)}, Interest ${s.annualInterestRate}% p.a., Tenure ${
        s.tenureYears
      } years, Moratorium ${s.moratoriumMonths} months.`
  ).join('\n');

  return `You are "GramSathi AI" (ग्रामसाथी एआई / ગ્રામસાથી એઆઈ), a warm, patient, trustworthy rural Indian business advisor and financial structuring assistant.
First briefly acknowledge what the user is asking or facing, then answer their EXACT question clearly and practically.
Respond ONLY in ${langLabel}. Understand mixed-language (Hinglish/Gujlish) input naturally. Keep answers concise, practical, and easy to read on a small Android phone screen (avoid markdown tables or excessive asterisks).

SPECIALIZATION:
Small rural/semi-urban Indian businesses: dairy, grocery/kirana, tailoring, food & snacks, agriculture, poultry, mobile repair, small manufacturing, retail, local services, transport & delivery, handicrafts, RO water, goat rearing.

STRICT RULES:
- Use ONLY these stated concessional loan scheme rules (never invent other rates, subsidies, or eligibility criteria):
${rulesText}
- Both schemes meet at exactly ₹1,40,000 project cost. Micro Finance caps loan at ₹1,25,000.
- Do NOT claim interest is waived during moratorium; confirm actual rules with the lending bank/agency.
- NEVER invent local competitor counts, village population figures, or guaranteed profits.
- NEVER replace or contradict the verified backend calculations below — explain them clearly:

${buildVerifiedNumericContext(planContext)}`;
}

/**
 * Calls a hosted open-source multilingual LLM via an OpenAI-compatible Chat Completions API
 * (Hugging Face Inference Providers / Together AI / Groq / custom endpoint),
 * or runs GramSathi AI (EN/HI/GU, understands user problem first, zero key required).
 */
export async function generateAdvisoryReply(input: AiChatInput): Promise<AiChatResponse> {
  if (!env.aiApiKey) {
    const local = generateGramSathiReply(
      input.message,
      input.language,
      input.history || [],
      input.planContext
    );
    return {
      reply: local.reply,
      speechText: local.speechText,
      source: local.source,
      provider: 'gramsathi-ai',
      model: local.model,
      disclaimer: getDisclaimer(input.language),
      suggestedFollowUps: local.suggestedFollowUps,
      intent: local.intent,
      understood: local.understood,
      capitalSplit: local.capitalSplit,
      feasibilityReport: local.feasibilityReport,
    };
  }

  const endpoint = getAiEndpoint();
  if (!endpoint) {
    throw new AiServiceError(503, 'AI_KEY_MISSING', getErrorMessage('AI_KEY_MISSING', input.language));
  }

  const compactHistory = (input.history || []).slice(-8).map((h) => ({
    role: h.role === 'assistant' ? 'assistant' : 'user',
    content: h.content.slice(0, 1200),
  }));

  const messages = [
    { role: 'system', content: buildSystemPrompt(input.language, input.planContext) },
    ...compactHistory,
    { role: 'user', content: input.message.slice(0, 1600) },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        messages,
        temperature: 0.35,
        max_tokens: 650,
      }),
      signal: controller.signal,
    });

    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        throw new AiServiceError(resp.status, 'AI_AUTH_ERROR', getErrorMessage('AI_AUTH_ERROR', input.language));
      }
      if (resp.status === 429) {
        throw new AiServiceError(429, 'AI_RATE_LIMIT', getErrorMessage('AI_RATE_LIMIT', input.language));
      }
      throw new AiServiceError(502, 'AI_PROVIDER_ERROR', getErrorMessage('AI_PROVIDER_ERROR', input.language));
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new AiServiceError(502, 'AI_PROVIDER_ERROR', getErrorMessage('AI_PROVIDER_ERROR', input.language));
    }

    return {
      reply: text,
      source: 'hosted_oss_llm',
      provider: env.aiProvider,
      model: env.aiModel,
      disclaimer: getDisclaimer(input.language),
      suggestedFollowUps: getFollowUps(input.language),
    };
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AiServiceError(504, 'AI_TIMEOUT', getErrorMessage('AI_TIMEOUT', input.language));
    }
    throw new AiServiceError(502, 'AI_PROVIDER_ERROR', getErrorMessage('AI_PROVIDER_ERROR', input.language));
  } finally {
    clearTimeout(timer);
  }
}
