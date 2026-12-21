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

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  preferredLanguage: Language;
  voiceEnabled: boolean;
  villageOrTown?: string | null;
  district?: string | null;
  state?: string | null;
}

export interface CategoryItem {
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
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

export interface LoanSchemeInfo {
  id: string;
  code: 'MICRO_FINANCE' | 'TERM_LOAN';
  name: LocalizedText;
  minProjectCost: number;
  maxProjectCost: number;
  fundingPercentage: number;
  maxLoanAmount: number;
  annualInterestRate: number;
  tenureYears: number;
  moratoriumMonths: number;
  repaymentFrequency: 'QUARTERLY';
  moratoriumNote: LocalizedText;
  eligibilityPoints: { hi: string[]; gu: string[]; en: string[] };
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

export interface QuarterlyRow {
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

export interface LoanCalcResult {
  inputMargin: number;
  rawProjectCost: number;
  rawPotentialLoan: number;
  projectCost: number;
  effectiveMargin: number;
  excessMargin: number;
  potentialLoan: number;
  fundingPctActual: number;
  marginPctActual: number;
  scheme: LoanSchemeInfo;
  boundaryNotes: { code: string; hi: string; gu: string; en: string }[];
  atExactBoundary140k: boolean;
  alternativeSchemeComparison?: {
    code: 'MICRO_FINANCE' | 'TERM_LOAN';
    name: LocalizedText;
    projectCost: number;
    loanAmount: number;
    effectiveMargin: number;
    annualInterestRate: number;
    tenureYears: number;
    moratoriumMonths: number;
    estimatedQuarterlyInstallment: number;
  };
  moratoriumInterestMode: 'ACCRUED_SEPARATELY' | 'CAPITALIZED';
  moratoriumInterestEstimate: number;
  totalQuarters: number;
  moratoriumQuarters: number;
  repaymentQuarters: number;
  quarterlyInstallment: number;
  totalInterestRepaymentPhase: number;
  totalInterestIncludingMoratorium: number;
  totalRepayment: number;
  firstRepaymentDate?: string;
  additionalCapitalRequired?: number;
  schemeSelectionReason?: LocalizedText;
  explanations: {
    level1Simple: LocalizedText;
    level2How: LocalizedText;
    level3Details: LocalizedText;
  };
  disclaimer: LocalizedText;
  schedule: QuarterlyRow[];
}

export interface ScenarioRow {
  id: 'LOW' | 'NORMAL' | 'HIGH';
  demandMultiplier: number;
  label: LocalizedText;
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
  normal: ScenarioRow;
  scenarios: ScenarioRow[];
  breakEvenCustomersPerDay: number | null;
  breakEvenMonthlyRevenue: number | null;
  recommendedWorkingCapital: number;
  monthlyOperatingCashOutflow: number;
  monthlyCashBufferAfterEmi: number;
  explanations: {
    level1Simple: LocalizedText;
    level2How: LocalizedText;
    level3Details: LocalizedText;
  };
}

export interface SwotPoint {
  title: LocalizedText;
  explanation: LocalizedText;
  basis: LocalizedText;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  action: LocalizedText;
}

export interface ThreatAssessmentItem {
  id: string;
  label: LocalizedText;
  level: 'LOW' | 'MEDIUM' | 'HIGH';
  explanation: LocalizedText;
  mitigation: LocalizedText;
}

export interface EquipmentSelectionItem {
  id: string;
  name: LocalizedText;
  purpose: LocalizedText;
  cost: number;
  essential: boolean;
  selected: boolean;
}

export interface RecommendationItem {
  categoryId: string;
  slug: string;
  name: LocalizedText;
  businessTitle: LocalizedText;
  imagePath: string;
  fitScore: number;
  bucket?: 'SUITABLE' | 'NEEDS_VERIFICATION' | 'HIGH_RISK';
  scoreBreakdown?: {
    demand: number;
    competition: number;
    budget: number;
    location: number;
    distribution: number;
    operations: number;
  };
  estimatedProjectCost: number;
  recommendedLoan: number;
  schemeCode: 'MICRO_FINANCE' | 'TERM_LOAN';
  investmentRange: { min: number; max: number };
  demandIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
  competitionIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
  seasonalityRisk?: 'LOW' | 'MEDIUM' | 'HIGH';
  localNeed?: LocalizedText;
  customerGroups?: LocalizedText;
  budgetSufficiency?: LocalizedText;
  infrastructureNeeded?: LocalizedText;
  skillsRequired?: LocalizedText;
  majorLimitations?: LocalizedText;
  advantages: LocalizedText[];
  risks: LocalizedText[];
  reason: LocalizedText;
  defaults: {
    dailyCustomers: number;
    sellingPrice: number;
    unitCost: number;
    monthlyFixed: CategoryItem['defaultMonthlyFixed'];
  };
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

export interface ManualCompetitorItem {
  id: string;
  name: string;
  distanceKm: number;
  category?: string;
  products?: string;
  sellingPrice?: string;
  services?: string;
  delivery?: boolean;
  demandNote?: string;
  note?: string;
  verificationStatus?: 'MAPPED' | 'USER_VERIFIED' | 'UNVERIFIED' | 'CLOSED';
}

export interface SelectedLocationInfo {
  displayName: string;
  villageOrTown: string;
  taluka?: string;
  district: string;
  state: string;
  pincode?: string;
  lat: number;
  lng: number;
  source: string;
  isApproximate: boolean;
}

export interface ActiveDraft {
  planId?: string;
  locationName: string;
  selectedLocation?: SelectedLocationInfo | null;
  availableMargin: number;
  businessType: string;
  selectedBusinessTitle?: string;
  hasSpace: boolean | null;
  existingEquipment?: string;
  preferredScale?: 'MICRO' | 'SMALL' | 'GROWING';
  experienceLevel: 'BEGINNER' | 'SOME' | 'EXPERIENCED';
  dailyCustomers: number;
  sellingPrice: number;
  productCost: number;
  workingDaysPerMonth: number;
  rent: number;
  electricity: number;
  transport: number;
  employees: number;
  otherExpenses: number;
  workingCapitalMonths: number;
  moratoriumInterestMode: 'ACCRUED_SEPARATELY' | 'CAPITALIZED';
  radiusKm: number;
  observedHouseholds?: number | null;
  observedCompetitorsCount?: number | null;
  manualCompetitors?: ManualCompetitorItem[];
  selectedEquipment?: EquipmentSelectionItem[];
  equipmentTotal?: number;
}
