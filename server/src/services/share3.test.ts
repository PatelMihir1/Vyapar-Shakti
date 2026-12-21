import { describe, it, expect } from 'vitest';
import { BUSINESS_CATEGORIES } from '../data/seedData.js';
import {
  buildCustomerSegmentation,
  getTop3OpportunitiesForLocation,
  scoreBusinessOpportunity,
} from './marketIntelligence.js';
import { analyzeLocalPricing } from './pricingEngine.js';
import { buildIntegratedFinancialRoadmap, calculateLoanDetails } from './financeEngine.js';
import { discoverBusinesses, analyzeLocalMarket } from './advisoryService.js';

describe('Share 3 — Hyperlocal Market Intelligence Engine', () => {
  it('builds dairy, agriculture, and grocery customer segments with formula transparency', () => {
    const dairy = buildCustomerSegmentation({
      businessSlug: 'dairy',
      households: 1000,
      householdSource: 'USER_PROVIDED',
      participationOverridePct: 20,
      monthlyConsumptionOverride: 30,
    });
    expect(dairy.segments.length).toBe(3);
    expect(dairy.segments[0].potentialCustomers).toBe(200);
    expect(dairy.segments[0].estMonthlyDemandUnits).toBe(6000);
    expect(dairy.segments[0].provenance.confidenceLevel).toBe('MEDIUM');

    const agri = buildCustomerSegmentation({
      businessSlug: 'agriculture',
      households: 500,
      householdSource: 'HISTORICAL_DATA',
    });
    expect(agri.segments.length).toBe(3);
    expect(agri.segments[0].provenance.confidenceLevel).toBe('LOW');

    const grocery = buildCustomerSegmentation({
      businessSlug: 'grocery',
      households: 800,
      householdSource: 'HISTORICAL_DATA',
    });
    expect(grocery.segments.length).toBe(3);
    expect(grocery.totalPotentialCustomers).toBeGreaterThan(0);
  });

  it('scores opportunity conservatively when OSM is offline and tracks missing info', () => {
    const dairyCat = BUSINESS_CATEGORIES.find((c) => c.slug === 'dairy')!;
    const offline = scoreBusinessOpportunity({
      cat: dairyCat,
      availableMargin: 50000,
      district: 'Sabarkantha',
      state: 'Gujarat',
      mappedCompetitorCount: 0,
      manualCompetitorCount: 0,
      settlementCount: 4,
      hasSpace: true,
      osmAvailable: false,
    });
    expect(offline.scoreOutOf100).toBeGreaterThanOrEqual(0);
    expect(offline.scoreOutOf100).toBeLessThanOrEqual(100);
    // Competition score stays neutral (10/20) when OSM offline
    const compFactor = offline.factors.find((f) => f.id === 'competition')!;
    expect(compFactor.score).toBe(10);
    expect(offline.missingInformation.length).toBeGreaterThanOrEqual(2);
    expect(offline.confidenceLevel).toBe('LOW');
    // Affordability factor includes ₹ symbol
    const affFactor = offline.factors.find((f) => f.id === 'affordability')!;
    expect(affFactor.reason.en).toContain('₹');
  });

  it('never gives full 20/20 competition score even with 0 mapped competitors', () => {
    const dairyCat = BUSINESS_CATEGORIES.find((c) => c.slug === 'dairy')!;
    const res = scoreBusinessOpportunity({
      cat: dairyCat,
      availableMargin: 50000,
      district: 'Anand',
      state: 'Gujarat',
      mappedCompetitorCount: 0,
      manualCompetitorCount: 0,
      settlementCount: 3,
      hasSpace: true,
      osmAvailable: true,
    });
    const compFactor = res.factors.find((f) => f.id === 'competition')!;
    expect(compFactor.score).toBe(16);
    expect(compFactor.reason.en.toLowerCase()).toContain('verification');
  });

  it('returns top 3 ranked opportunities in descending score order', () => {
    const top3 = getTop3OpportunitiesForLocation({
      availableMargin: 50000,
      district: 'Sabarkantha',
      state: 'Gujarat',
      hasSpace: true,
      osmAvailable: false,
    });
    expect(top3.length).toBe(3);
    expect(top3[0].scoreOutOf100).toBeGreaterThanOrEqual(top3[1].scoreOutOf100);
    expect(top3[1].scoreOutOf100).toBeGreaterThanOrEqual(top3[2].scoreOutOf100);
  });
});

describe('Share 3 — Local Product Pricing & Market Size Engine', () => {
  it('ignores incompatible units and maintains Economy < Standard < Premium and TAM >= SAM >= Initial', async () => {
    const res = await analyzeLocalPricing({
      businessSlug: 'dairy',
      unit: 'litre',
      purchaseCost: 42,
      transportCost: 3,
      packagingCost: 2,
      desiredMarginPct: 20,
      state: 'Gujarat',
      district: 'Sabarkantha',
      addressableHouseholds: 1200,
      monthlyConsumptionUnits: 20,
      potentialCustomers: 120,
      userObservedPrices: [
        { name: 'Local Dairy A', unit: 'litre', price: 62 },
        { name: 'Local Dairy B', unit: 'litre', price: 66 },
        { name: 'Bulk Tanker', unit: 'quintal', price: 5000 }, // incompatible unit — must be ignored!
      ],
    });
    expect(res.observedPriceStats?.count).toBe(2);
    expect(res.observedPriceStats?.avg).toBe(64);
    expect(res.recommendedPricing.economy.price).toBeLessThanOrEqual(res.recommendedPricing.standard.price);
    expect(res.recommendedPricing.standard.price).toBeLessThan(res.recommendedPricing.premium.price);
    expect(res.marketSize.totalAddressableMarketMonthly).toBeGreaterThanOrEqual(res.marketSize.serviceableMarketMonthly);
    expect(res.marketSize.serviceableMarketMonthly).toBeGreaterThanOrEqual(res.marketSize.estimatedMonthlySalesOpportunity);
    expect(res.agmarknetStatus).toBe('REFERENCE_SNAPSHOT');
    expect(res.observedPrices.some((p) => p.priceType === 'HISTORICAL')).toBe(true);
  });
});

describe('Share 3 — Integrated Business Financial Roadmap', () => {
  it('produces all 17 connected summary values and a 12-month timeline respecting moratorium', () => {
    const rm = buildIntegratedFinancialRoadmap({
      availableMargin: 50000,
      dailyCustomers: 80,
      sellingPrice: 60,
      productCost: 40,
      workingDaysPerMonth: 26,
      rent: 4000,
      electricity: 1500,
      transport: 2000,
      employees: 6000,
      otherExpenses: 1000,
      workingCapitalMonths: 2,
      singleBuyerRisk: false,
      moratoriumInterestMode: 'ACCRUED_SEPARATELY',
    });

    const keys = [
      'projectCost',
      'availableCapital',
      'potentialLoan',
      'ownContribution',
      'equipmentCost',
      'rentDeposit',
      'initialStock',
      'workingCapital',
      'monthlyOperatingExpenses',
      'monthlySales',
      'grossProfit',
      'operatingProfit',
      'breakEvenCustomersPerDay',
      'quarterlyInstallment',
      'moratoriumInterest',
      'monthlyCashFlowAfterEmi',
      'cashReserve',
    ] as const;
    for (const k of keys) {
      expect(k in rm.summary).toBe(true);
    }

    expect(rm.summary.projectCost).toBe(500000);
    expect(rm.summary.potentialLoan).toBe(450000);
    expect(rm.monthlyTimeline.length).toBe(12);
    // Term Loan has 6-month moratorium -> M1..M6 have 0 loanPayment, M9 & M12 have quarterly EMI
    expect(rm.monthlyTimeline[0].inMoratorium).toBe(true);
    expect(rm.monthlyTimeline[0].loanPayment).toBe(0);
    expect(rm.monthlyTimeline[5].inMoratorium).toBe(true);
    expect(rm.monthlyTimeline[6].inMoratorium).toBe(false);
    expect(rm.monthlyTimeline[8].loanPayment).toBe(rm.summary.quarterlyInstallment);
    expect(rm.monthlyTimeline[11].loanPayment).toBe(rm.summary.quarterlyInstallment);
  });

  it('triggers INSUFFICIENT_INFO when core inputs are missing', () => {
    const rm = buildIntegratedFinancialRoadmap({
      availableMargin: 0,
      dailyCustomers: 0,
      sellingPrice: 0,
      productCost: 0,
      rent: 0,
      electricity: 0,
      transport: 0,
      employees: 0,
      otherExpenses: 0,
    });
    expect(rm.decisionStatus).toBe('INSUFFICIENT_INFO');
  });

  it('triggers automatic warnings including SELLING_BELOW_COST, HIGH_FIXED_COST, SINGLE_BUYER_DEPENDENCY, and FINANCIALLY_RISKY', () => {
    const risky = buildIntegratedFinancialRoadmap({
      availableMargin: 20000,
      dailyCustomers: 20,
      sellingPrice: 30,
      productCost: 35,
      rent: 5000,
      electricity: 2000,
      transport: 2000,
      employees: 5000,
      otherExpenses: 1000,
      workingCapitalMonths: 3,
      singleBuyerRisk: true,
    });
    const codes = risky.warnings.map((w) => w.code);
    expect(codes).toContain('SELLING_BELOW_COST');
    expect(codes).toContain('HIGH_FIXED_COST');
    expect(codes).toContain('NEGATIVE_CASH_FLOW');
    expect(codes).toContain('EMI_SHORTFALL');
    expect(codes).toContain('SINGLE_BUYER_DEPENDENCY');
    expect(risky.decisionStatus).toBe('FINANCIALLY_RISKY');
  });

  it('triggers FEASIBLE and FEASIBLE_WITH_ADJUSTMENTS statuses accurately', () => {
    const adj = buildIntegratedFinancialRoadmap({
      availableMargin: 100000,
      dailyCustomers: 120,
      sellingPrice: 80,
      productCost: 40,
      workingDaysPerMonth: 26,
      rent: 5000,
      electricity: 2000,
      transport: 2000,
      employees: 10000,
      otherExpenses: 1000,
      workingCapitalMonths: 2,
      singleBuyerRisk: true, // only medium warning
      equipmentCost: 200000,
      rentDeposit: 10000,
      initialStock: 100000,
    });
    expect(adj.decisionStatus).toBe('FEASIBLE_WITH_ADJUSTMENTS');

    const feasible = buildIntegratedFinancialRoadmap({
      availableMargin: 100000,
      dailyCustomers: 120,
      sellingPrice: 80,
      productCost: 40,
      workingDaysPerMonth: 26,
      rent: 5000,
      electricity: 2000,
      transport: 2000,
      employees: 10000,
      otherExpenses: 1000,
      workingCapitalMonths: 2,
      singleBuyerRisk: false,
      equipmentCost: 200000,
      rentDeposit: 10000,
      initialStock: 100000,
    });
    expect(feasible.warnings.length).toBe(0);
    expect(feasible.decisionStatus).toBe('FEASIBLE');
  });

  it('triggers HIGH_BREAKEVEN and INSUFFICIENT_INITIAL_CAPITAL warnings when thresholds are crossed', () => {
    const res = buildIntegratedFinancialRoadmap({
      availableMargin: 10000,
      dailyCustomers: 18,
      sellingPrice: 100,
      productCost: 50,
      workingDaysPerMonth: 26,
      rent: 8000,
      electricity: 3000,
      transport: 2000,
      employees: 6000,
      otherExpenses: 1000,
      workingCapitalMonths: 3,
      equipmentCost: 80000,
      rentDeposit: 20000,
      initialStock: 40000,
    });
    const codes = res.warnings.map((w) => w.code);
    expect(codes).toContain('HIGH_BREAKEVEN');
    expect(codes).toContain('INSUFFICIENT_INITIAL_CAPITAL');
    expect(codes).toContain('INSUFFICIENT_WORKING_CAPITAL');
  });
});

describe('Final Hackathon Upgrades', () => {
  it('discoverBusinesses returns 3 recommendation buckets and 100-pt scoring methodology', () => {
    const res = discoverBusinesses({
      locationName: 'Anand, Gujarat',
      availableMargin: 100000,
      hasSpace: true,
      experienceLevel: 'BEGINNER',
      language: 'gu',
    });
    expect(res.recommendations.length).toBeGreaterThanOrEqual(8);
    expect(res.buckets).toBeDefined();
    expect(
      res.buckets.suitable.length + res.buckets.needsVerification.length + res.buckets.highRisk.length
    ).toBe(res.recommendations.length);
    const totalWeight = res.scoringMethodology.weights.reduce((s, w) => s + w.max, 0);
    expect(totalWeight).toBe(100);
    expect(res.recommendations[0].localNeed.gu.length).toBeGreaterThan(5);
    expect(res.recommendations[0].infrastructureNeeded.en.length).toBeGreaterThan(5);
    for (const rec of res.recommendations) {
      expect(rec.localNeed.en).not.toContain('Convenient local access to');
      expect(rec.customerGroups.en).not.toBe('Local village households, nearby hamlets & small businesses.');
      expect(rec.infrastructureNeeded.gu.length).toBeGreaterThan(5);
      expect(rec.skillsRequired.hi.length).toBeGreaterThan(5);
      expect(rec.majorLimitations.en.length).toBeGreaterThan(10);
    }
  });

  it('analyzeLocalMarket returns detailedSwot (4 quadrants) and 9-dimension threatAssessment', async () => {
    const res = await analyzeLocalMarket({
      locationName: 'Anand, Gujarat',
      radiusKm: 7,
      businessSlug: 'dairy',
      availableMargin: 100000,
      hasSpace: true,
    });
    expect(res.detailedSwot.strengths.length).toBeGreaterThanOrEqual(2);
    expect(res.detailedSwot.weaknesses.length).toBeGreaterThanOrEqual(2);
    expect(res.detailedSwot.opportunities.length).toBeGreaterThanOrEqual(2);
    expect(res.detailedSwot.threats.length).toBeGreaterThanOrEqual(2);
    expect(res.detailedSwot.strengths[0].action.gu.length).toBeGreaterThan(5);
    expect(res.threatAssessment.length).toBe(9);
    expect(['LOW', 'MEDIUM', 'HIGH']).toContain(res.threatAssessment[0].level);
    expect(res.lastCheckedAt).toBeTruthy();
  });

  it('calculateLoanDetails includes firstRepaymentDate and localized schemeSelectionReason', () => {
    const res = calculateLoanDetails({ availableMargin: 100000 });
    expect(res.firstRepaymentDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.schemeSelectionReason.en).toContain('Term Loan');
    expect(res.schemeSelectionReason.gu.length).toBeGreaterThan(10);
    expect(res.schemeSelectionReason.hi.length).toBeGreaterThan(10);
  });

  it('analyzeLocalPricing exposes gross/net margins and recommendation text', async () => {
    const res = await analyzeLocalPricing({
      businessSlug: 'dairy',
      purchaseCost: 50,
      transportCost: 2,
      packagingCost: 1,
      desiredMarginPct: 25,
      district: 'Anand',
      state: 'Gujarat',
    });
    expect(res.margins.grossMarginPct).toBeGreaterThan(0);
    expect(res.margins.netMarginPct).toBeGreaterThan(0);
    expect(res.pricingRecommendation.gu.length).toBeGreaterThan(5);
  });
});
