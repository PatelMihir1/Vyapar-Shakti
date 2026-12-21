import {
  CategoryItem,
  FeasibilityResult,
  Language,
  LoanCalcResult,
  LoanSchemeInfo,
  RecommendationItem,
  UserProfile,
} from '../types';

const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem('vs_token') || localStorage.getItem('av_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('vs_token', token);
    localStorage.removeItem('av_token');
  } else {
    localStorage.removeItem('vs_token');
    localStorage.removeItem('av_token');
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!resp.ok) {
    let errMsg = `Request failed (${resp.status})`;
    let code: string | undefined;
    try {
      const body = await resp.json();
      if (body?.error) errMsg = body.error;
      if (body?.code) code = body.code;
    } catch {
      // ignore parse error
    }
    throw new ApiError(resp.status, errMsg, code);
  }
  return resp.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      service: string;
      storageMode: string;
      dataReferenceDate: string;
      ai: { configured: boolean; provider: string; model: string; localRuleGuideAvailable?: boolean };
      speech: {
        cloudSttConfigured: boolean;
        cloudTtsConfigured: boolean;
        sttProvider: string;
        ttsProvider: string;
      };
    }>('/health'),

  getAiStatus: () => request<{ configured: boolean; provider: string; model: string }>('/ai/status'),
  getSpeechStatus: () =>
    request<{
      cloudSttConfigured: boolean;
      cloudTtsConfigured: boolean;
      sttProvider: string;
      ttsProvider: string;
      supportedLanguages: string[];
    }>('/speech/status'),

  transcribeAudio: (payload: { audioBase64: string; mimeType?: string; language: Language }) =>
    request<{ transcript: string; languageCode: string; provider: string }>('/speech/transcribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  synthesizeSpeech: (payload: { text: string; language: Language }) =>
    request<{ audioBase64: string; mimeType: string; languageCode: string; provider: string }>('/speech/synthesize', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCategories: () => request<{ categories: CategoryItem[]; dataReferenceDate: string }>('/categories'),
  getSchemes: () => request<{ schemes: LoanSchemeInfo[]; dataReferenceDate: string }>('/schemes'),

  // Indian Location System APIs
  getStates: () =>
    request<{
      states: Array<{ code: string; name: { en: string; hi: string; gu: string }; type: 'STATE' | 'UT'; districtCount: number }>;
    }>('/locations/states'),

  getDistricts: (stateCodeOrName: string) =>
    request<{
      state: string;
      districts: Array<{ name: string; lat: number | null; lng: number | null; talukas: string[] }>;
    }>(`/locations/districts?state=${encodeURIComponent(stateCodeOrName)}`),

  lookupPincode: (pin: string) =>
    request<{ status: 'FOUND' | 'NOT_FOUND' | 'OFFLINE'; pincode: string; places: any[]; message: string }>(
      `/locations/pincode/${encodeURIComponent(pin)}`
    ),

  searchLocations: (q: string) =>
    request<{ status: 'FOUND' | 'OFFLINE' | 'EMPTY'; results: any[] }>(
      `/locations/search?q=${encodeURIComponent(q)}`
    ),

  reverseGeocode: (lat: number, lng: number) =>
    request<{ place: any }>('/locations/reverse', { method: 'POST', body: JSON.stringify({ lat, lng }) }),

  advisoryExplain: (payload: {
    message: string;
    language: Language;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    planContext?: Record<string, unknown> | null;
  }) =>
    request<{
      reply: string;
      speechText?: string;
      source: 'gramsathi_ai';
      model: string;
      intent: string;
      understood?: {
        detectedLanguage: Language;
        intent: string;
        intentLabel: { en: string; hi: string; gu: string };
        detectedIntents: string[];
        margin: number | null;
        marginSource: string;
        sectorId: string;
        sectorName: string;
        comparedSectorId: string | null;
        location: string;
        problemFocus: string | null;
        summary: { en: string; hi: string; gu: string };
      };
      suggestedFollowUps: string[];
      capitalSplit?: any;
      feasibilityReport?: any;
    }>('/advisory/explain', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getGramSathiReport: (payload: {
    locationName: string;
    sector: string;
    availableMargin: number;
    language: Language;
    planContext?: Record<string, unknown> | null;
  }) =>
    request<{
      loan: LoanCalcResult;
      capitalSplit: {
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
      };
      report: {
        location: string;
        sectorId: string;
        sectorIcon: string;
        sectorName: string;
        expectedNetMarginPct: number;
        breakEvenMonths: number;
        marketReach: { population5to10km: number; households5to10km: number; targetHouseholds: number; summary: string; channels: string[] };
        opportunities: string[];
        swot: { strengths: string[]; weaknesses: string[]; opportunities: string[]; threats: string[] };
        threats: { seasonalRisk: string; sectorThreats: string[]; mitigation: string[] };
        competitors: { estimatedCount: number; saturationLevel: 'low' | 'medium' | 'high'; saturationLabel: string; summary: string };
        productValue: { localMonthlyMarket: number; unitEconomics: string; pricingStrategy: string; summary: string };
        roadmap: string[];
      };
    }>('/gramsathi/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  discoverBusinesses: (payload: {
    locationName: string;
    availableMargin: number;
    businessType?: string;
    hasSpace?: boolean;
    existingEquipment?: string;
    preferredScale?: 'MICRO' | 'SMALL' | 'GROWING';
    competitorCount?: number | null;
    experienceLevel?: 'BEGINNER' | 'SOME' | 'EXPERIENCED';
    language: Language;
  }) =>
    request<{
      recommendations: RecommendationItem[];
      loanSummary: LoanCalcResult;
      locationMeta: { lat: number; lng: number; state: string; district: string; isApproximate: boolean };
      dataNotice: { hi: string; gu: string; en: string };
    }>('/businesses/discover', { method: 'POST', body: JSON.stringify(payload) }),

  analyzeMarket: (payload: {
    locationName: string;
    radiusKm: number;
    businessSlug: string;
    latitude?: number;
    longitude?: number;
    state?: string;
    district?: string;
    availableMargin?: number;
    manualCompetitorCount?: number;
    manualHouseholds?: number;
    participationOverridePct?: number;
    monthlyConsumptionOverride?: number;
    hasSpace?: boolean;
  }) => request<any>('/market/analyze', { method: 'POST', body: JSON.stringify(payload) }),

  analyzePricing: (payload: {
    businessSlug: string;
    productName?: string;
    unit?: string;
    purchaseCost: number;
    transportCost?: number;
    packagingCost?: number;
    storageCost?: number;
    labourCost?: number;
    otherCost?: number;
    desiredMarginPct?: number;
    state?: string;
    district?: string;
    userObservedPrices?: Array<{ name: string; unit: string; price: number }>;
    potentialCustomers?: number;
    monthlyConsumptionUnits?: number;
    addressableHouseholds?: number;
  }) => request<any>('/pricing/analyze', { method: 'POST', body: JSON.stringify(payload) }),

  getFinancialRoadmap: (payload: {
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
    singleBuyerRisk?: boolean;
    moratoriumInterestMode?: 'ACCRUED_SEPARATELY' | 'CAPITALIZED';
  }) => request<any>('/financial/roadmap', { method: 'POST', body: JSON.stringify(payload) }),

  generateMarketStrategy: (payload: {
    locationName: string;
    radiusKm: number;
    businessSlug: string;
    availableMargin: number;
    language: Language;
    state?: string;
    district?: string;
    manualCompetitorCount?: number;
  }) =>
    request<{ strategy: string; source: string; model: string; market: any }>('/market/strategy', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  calculateFeasibility: (payload: {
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
  }) => request<FeasibilityResult>('/feasibility/calculate', { method: 'POST', body: JSON.stringify(payload) }),

  calculateLoan: (payload: {
    availableMargin: number;
    preferredScheme?: 'AUTO' | 'MICRO_FINANCE' | 'TERM_LOAN';
    overrideProjectCost?: number;
    moratoriumInterestMode?: 'ACCRUED_SEPARATELY' | 'CAPITALIZED';
  }) => request<LoanCalcResult>('/loans/calculate', { method: 'POST', body: JSON.stringify(payload) }),

  getRepaymentSchedule: (payload: {
    availableMargin: number;
    preferredScheme?: 'AUTO' | 'MICRO_FINANCE' | 'TERM_LOAN';
    moratoriumInterestMode?: 'ACCRUED_SEPARATELY' | 'CAPITALIZED';
    monthlyRevenue: number;
    monthlyOperatingExpenses: number;
    monthsToProject?: number;
  }) =>
    request<{
      loan: LoanCalcResult;
      cashFlow: Array<{
        month: number;
        label: string;
        inMoratorium: boolean;
        inflow: number;
        operatingOutflow: number;
        loanOutflow: number;
        totalOutflow: number;
        netCash: number;
        cumulativeCash: number;
      }>;
    }>('/repayment/schedule', { method: 'POST', body: JSON.stringify(payload) }),

  aiChat: (payload: {
    message: string;
    language: Language;
    sessionId?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    planContext?: Record<string, unknown> | null;
  }) =>
    request<{
      reply: string;
      speechText?: string;
      source: 'hosted_oss_llm' | 'gramsathi_ai';
      provider: string;
      model: string;
      disclaimer: string;
      suggestedFollowUps: string[];
      intent?: string;
      understood?: {
        detectedLanguage: Language;
        intent: string;
        intentLabel: { en: string; hi: string; gu: string };
        detectedIntents: string[];
        margin: number | null;
        marginSource: string;
        sectorId: string;
        sectorName: string;
        comparedSectorId: string | null;
        location: string;
        problemFocus: string | null;
        summary: { en: string; hi: string; gu: string };
      };
      capitalSplit?: any;
      feasibilityReport?: any;
    }>('/ai/chat', { method: 'POST', body: JSON.stringify(payload) }),

  // Auth
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    preferredLanguage: Language;
    villageOrTown?: string;
    district?: string;
    state?: string;
  }) => request<{ token: string; user: UserProfile }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: UserProfile }>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  me: () => request<{ user: UserProfile }>('/auth/me'),

  updatePreferences: (payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>('/auth/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteAccount: () => request<{ deleted: boolean }>('/auth/me', { method: 'DELETE' }),

  // Plans & Reports
  listPlans: () => request<{ plans: any[]; requiresLogin?: boolean }>('/plans'),
  savePlan: (payload: Record<string, unknown>) =>
    request<{ plan: any }>('/plans', { method: 'POST', body: JSON.stringify(payload) }),
  updatePlan: (id: string, payload: Record<string, unknown>) =>
    request<{ plan: any }>(`/plans/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePlan: (id: string) => request<{ deleted: boolean }>(`/plans/${id}`, { method: 'DELETE' }),

  listReports: () => request<{ reports: any[]; requiresLogin?: boolean }>('/reports'),
  generateReport: (payload: {
    planId?: string | null;
    title: string;
    language: Language;
    isDemo?: boolean;
    reportData: Record<string, unknown>;
  }) => request<{ report: any }>('/reports/generate', { method: 'POST', body: JSON.stringify(payload) }),

  exportPdfBlob: async (payload: {
    title: string;
    language: Language;
    isDemo?: boolean;
    reportData: Record<string, unknown>;
  }): Promise<Blob> => {
    const token = getAuthToken();
    const resp = await fetch(`${API_BASE}/reports/export-pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error('Could not generate PDF report.');
    return resp.blob();
  },
};
