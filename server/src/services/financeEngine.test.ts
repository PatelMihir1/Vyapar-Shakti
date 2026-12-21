import { describe, it, expect } from 'vitest';
import {
  buildMonthlyCashFlowProjection,
  calculateFeasibility,
  calculateLoanDetails,
} from './financeEngine.js';

describe('Vyapar Shakti Deterministic Finance Engine — P11 Rules', () => {
  it('handles zero margin gracefully with boundary note', () => {
    const res = calculateLoanDetails({ availableMargin: 0 });
    expect(res.projectCost).toBe(0);
    expect(res.potentialLoan).toBe(0);
    expect(res.boundaryNotes.some((n) => n.code === 'ZERO_MARGIN')).toBe(true);
  });

  it('calculates Micro Finance scheme for ₹10,000 margin → ₹1,00,000 project', () => {
    const res = calculateLoanDetails({ availableMargin: 10000 });
    expect(res.scheme.code).toBe('MICRO_FINANCE');
    expect(res.projectCost).toBe(100000);
    expect(res.potentialLoan).toBe(90000);
    expect(res.effectiveMargin).toBe(10000);
    expect(res.scheme.annualInterestRate).toBe(6.5);
    expect(res.scheme.tenureYears).toBe(3);
    expect(res.scheme.moratoriumMonths).toBe(3);
    expect(res.totalQuarters).toBe(12);
    expect(res.moratoriumQuarters).toBe(1);
    expect(res.repaymentQuarters).toBe(11);
    expect(res.schedule[res.schedule.length - 1].closingBalance).toBe(0);
  });

  it('enforces Micro Finance ₹1.25L loan cap at exact ₹1.40L boundary (margin ₹14,000)', () => {
    const res = calculateLoanDetails({ availableMargin: 14000 });
    expect(res.atExactBoundary140k).toBe(true);
    expect(res.projectCost).toBe(140000);
    // 90% of 140k is 126k, but Micro Finance caps loan at 125k
    expect(res.scheme.code).toBe('MICRO_FINANCE');
    expect(res.potentialLoan).toBe(125000);
    expect(res.effectiveMargin).toBe(15000);
    expect(res.boundaryNotes.some((n) => n.code === 'MICRO_LOAN_CAP_125K')).toBe(true);
    expect(res.boundaryNotes.some((n) => n.code === 'EXACT_140K_BOUNDARY')).toBe(true);
    // Alternative Term Loan option at exact boundary gives ₹1.26L loan
    expect(res.alternativeSchemeComparison?.code).toBe('TERM_LOAN');
    expect(res.alternativeSchemeComparison?.loanAmount).toBe(126000);
  });

  it('selects Term Loan scheme for ₹1,00,000 margin → ₹10,00,000 project', () => {
    const res = calculateLoanDetails({ availableMargin: 100000 });
    expect(res.scheme.code).toBe('TERM_LOAN');
    expect(res.projectCost).toBe(1000000);
    expect(res.potentialLoan).toBe(900000);
    expect(res.effectiveMargin).toBe(100000);
    expect(res.scheme.annualInterestRate).toBe(8);
    expect(res.scheme.tenureYears).toBe(7);
    expect(res.scheme.moratoriumMonths).toBe(6);
    expect(res.totalQuarters).toBe(28);
    expect(res.moratoriumQuarters).toBe(2);
    expect(res.repaymentQuarters).toBe(26);
    expect(res.schedule[res.schedule.length - 1].closingBalance).toBe(0);
  });

  it('caps Term Loan at ₹50L project cost / ₹45L loan when margin exceeds ₹5L', () => {
    const res = calculateLoanDetails({ availableMargin: 600000 });
    expect(res.scheme.code).toBe('TERM_LOAN');
    expect(res.projectCost).toBe(5000000);
    expect(res.potentialLoan).toBe(4500000);
    expect(res.effectiveMargin).toBe(500000);
    expect(res.excessMargin).toBe(100000);
    expect(res.boundaryNotes.some((n) => n.code === 'TERM_MAX_CAP')).toBe(true);
  });

  it('handles capitalized moratorium interest mode cleanly', () => {
    const separate = calculateLoanDetails({
      availableMargin: 100000,
      moratoriumInterestMode: 'ACCRUED_SEPARATELY',
    });
    const capitalized = calculateLoanDetails({
      availableMargin: 100000,
      moratoriumInterestMode: 'CAPITALIZED',
    });
    expect(capitalized.quarterlyInstallment).toBeGreaterThan(separate.quarterlyInstallment);
    expect(capitalized.schedule[capitalized.schedule.length - 1].closingBalance).toBe(0);
  });

  it('overrides invalid forced Micro Finance request above ₹1.40L', () => {
    const res = calculateLoanDetails({ availableMargin: 50000, preferredScheme: 'MICRO_FINANCE' });
    expect(res.scheme.code).toBe('TERM_LOAN');
    expect(res.boundaryNotes.some((n) => n.code === 'EXCEEDS_MICRO_MAX')).toBe(true);
  });

  it('computes feasibility scenarios, break-even and working capital accurately', () => {
    const feas = calculateFeasibility({
      dailyCustomers: 50,
      sellingPrice: 100,
      productCost: 60,
      workingDaysPerMonth: 26,
      rent: 5000,
      electricity: 2000,
      transport: 2000,
      employees: 8000,
      otherExpenses: 1000,
      workingCapitalMonths: 2,
    });
    // Daily revenue = 5000, monthly revenue = 130000, COGS = 78000, gross = 52000, fixed = 18000, op profit = 34000
    expect(feas.normal.dailyRevenue).toBe(5000);
    expect(feas.normal.monthlyRevenue).toBe(130000);
    expect(feas.normal.monthlyOperatingProfit).toBe(34000);
    // Unit contribution = 40 -> break-even customers/day = 18000 / (40 * 26) = 17.31
    expect(feas.breakEvenCustomersPerDay).toBeCloseTo(17.31, 1);
    expect(feas.scenarios.length).toBe(3);
    expect(feas.scenarios[0].monthlyRevenue).toBeLessThan(feas.scenarios[1].monthlyRevenue);
    expect(feas.scenarios[2].monthlyRevenue).toBeGreaterThan(feas.scenarios[1].monthlyRevenue);
  });

  it('handles unreachable break-even when selling price <= product cost', () => {
    const feas = calculateFeasibility({
      dailyCustomers: 20,
      sellingPrice: 50,
      productCost: 60,
      rent: 2000,
      electricity: 1000,
      transport: 500,
      employees: 0,
      otherExpenses: 500,
    });
    expect(feas.breakEvenCustomersPerDay).toBeNull();
    expect(feas.normal.isProfitable).toBe(false);
  });

  it('handles ₹13,999 (below boundary) and ₹14,001 (above boundary) accurately', () => {
    const below = calculateLoanDetails({ availableMargin: 13999 });
    expect(below.scheme.code).toBe('MICRO_FINANCE');
    expect(below.projectCost).toBe(139990);
    expect(below.potentialLoan).toBe(125000); // capped at ₹1.25L because 90% = ₹125,991

    const above = calculateLoanDetails({ availableMargin: 14001 });
    expect(above.scheme.code).toBe('TERM_LOAN');
    expect(above.projectCost).toBe(140010);
    expect(above.potentialLoan).toBe(126009);
  });

  it('clamps negative margin input safely to zero', () => {
    const res = calculateLoanDetails({ availableMargin: -25000 });
    expect(res.inputMargin).toBe(0);
    expect(res.projectCost).toBe(0);
    expect(res.potentialLoan).toBe(0);
    expect(res.boundaryNotes.some((n) => n.code === 'ZERO_MARGIN')).toBe(true);
  });

  it('builds 12-month cash flow projection respecting moratorium quarters', () => {
    const rows = buildMonthlyCashFlowProjection(150000, 100000, 48000, 6, 6000, 12);
    expect(rows.length).toBe(12);
    expect(rows[0].inMoratorium).toBe(true);
    expect(rows[0].loanOutflow).toBe(6000);
    expect(rows[8].inMoratorium).toBe(false);
    expect(rows[8].loanOutflow).toBe(48000); // M9 is quarter-end
    expect(rows[7].loanOutflow).toBe(0); // M8 is mid-quarter
  });
});
