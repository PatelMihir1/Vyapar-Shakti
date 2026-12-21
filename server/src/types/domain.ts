export type Language = 'hi' | 'gu' | 'en';

export type DataSourceType =
  | 'VERIFIED_GOVERNMENT_INFO'
  | 'OFFICIAL_PUBLIC_DATASET'
  | 'VERIFIED_BUSINESS_DIRECTORY'
  | 'USER_PROVIDED'
  | 'AI_OR_MODEL_ESTIMATE';

export interface LocalizedText {
  hi: string;
  gu: string;
  en: string;
}

export interface LoanSchemeRule {
  id: string;
  code: 'MICRO_FINANCE' | 'TERM_LOAN';
  name: LocalizedText;
  minProjectCost: number;
  maxProjectCost: number;
  fundingPercentage: number; // 0.90
  maxLoanAmount: number;
  annualInterestRate: number; // percent e.g. 6.5, 8
  tenureYears: number;
  moratoriumMonths: number;
  repaymentFrequency: 'QUARTERLY';
  moratoriumNote: LocalizedText;
  eligibilityPoints: {
    hi: string[];
    gu: string[];
    en: string[];
  };
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

export interface BusinessCategoryItem {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  minInvestment: number;
  maxInvestment: number;
  typicalMarginPct: number;
  typicalGrossMarginPct: number;
  defaultDailyCustomers: number;
  defaultSellingPrice: number;
  defaultUnitCost: number;
  defaultMonthlyFixed: {
    rent: number;
    electricity: number;
    transport: number;
    employees: number;
    other: number;
  };
  spaceRequired: boolean;
  seasonalityRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  demandLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  competitionLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  imagePath: string;
  iconName: string;
  sampleBusinesses: {
    name: LocalizedText;
    minInvestment: number;
    maxInvestment: number;
    advantages: LocalizedText[];
    risks: LocalizedText[];
    idealFor: LocalizedText;
  }[];
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  passwordHash: string;
  preferredLanguage: Language;
  voiceEnabled: boolean;
  villageOrTown?: string | null;
  district?: string | null;
  state?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessPlanRecord {
  id: string;
  userId?: string | null;
  title: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
  currentStep: number;
  language: Language;
  locationName?: string | null;
  district?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  availableMargin?: number | null;
  businessType?: string | null;
  selectedBusiness?: string | null;
  hasSpace?: boolean | null;
  experienceLevel?: string | null;
  onboardingData?: Record<string, unknown> | null;
  marketAnalysis?: Record<string, unknown> | null;
  feasibilityData?: Record<string, unknown> | null;
  loanCalculation?: Record<string, unknown> | null;
  repaymentPlan?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRecord {
  id: string;
  userId?: string | null;
  planId?: string | null;
  title: string;
  language: Language;
  isDemo: boolean;
  reportData: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageRecord {
  id: string;
  userId?: string | null;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  language: Language;
  source?: string | null;
  createdAt: string;
}
