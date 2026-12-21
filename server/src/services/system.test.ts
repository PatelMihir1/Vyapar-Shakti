import { describe, it, expect } from 'vitest';
import { BUSINESS_CATEGORIES } from '../data/seedData.js';
import { INDIA_STATES } from '../data/indiaLocations.js';
import { calculateHaversineKm, getDistrictsForState, getStatesList } from './locationService.js';
import { discoverBusinesses, analyzeLocalMarket } from './advisoryService.js';
import { getScaGuidanceForState, resolveDemographicBaseline } from '../data/demographicsData.js';
import { AiServiceError, generateAdvisoryReply } from './aiService.js';

describe('India Location & Haversine Distance Engine', () => {
  it('includes all 28 Indian states and 8 union territories (36 total)', () => {
    const states = getStatesList();
    expect(states.length).toBe(36);
    expect(states.filter((s) => s.type === 'STATE').length).toBe(28);
    expect(states.filter((s) => s.type === 'UT').length).toBe(8);
  });

  it('cascades Gujarat -> Sabarkantha -> Khedbrahma taluka', () => {
    const districts = getDistrictsForState('GJ');
    const sabarkantha = districts.find((d) => d.name === 'Sabarkantha');
    expect(sabarkantha).toBeDefined();
    expect(sabarkantha?.talukas).toContain('Khedbrahma');
  });

  it('calculates Haversine straight-line distance accurately (Ahmedabad to Anand ~64 km)', () => {
    const km = calculateHaversineKm(23.0225, 72.5714, 22.5645, 72.9289);
    expect(km).toBeGreaterThan(60);
    expect(km).toBeLessThan(70);
  });
});

describe('Independent 12-Category Business Advisory Engine', () => {
  it('contains all 12 rural/semi-urban business categories including poultry, retail & transport', () => {
    expect(BUSINESS_CATEGORIES.length).toBe(12);
    const slugs = BUSINESS_CATEGORIES.map((c) => c.slug);
    expect(slugs).toContain('poultry');
    expect(slugs).toContain('retail');
    expect(slugs).toContain('transport-delivery');
    expect(slugs).toContain('other-rural');
  });

  it('ranks recommendations with transparent needsVerification notes and supports different budgets', () => {
    const small = discoverBusinesses({
      locationName: 'Anand, Gujarat',
      availableMargin: 10000,
      hasSpace: false,
      preferredScale: 'MICRO',
    });
    expect(small.recommendations.length).toBe(12);
    expect(small.recommendations[0].fitScore).toBeGreaterThanOrEqual(small.recommendations[11].fitScore);
    expect(small.recommendations[0].needsVerification.length).toBeGreaterThan(0);

    const larger = discoverBusinesses({
      locationName: 'Sabarkantha, Gujarat',
      availableMargin: 100000,
      hasSpace: true,
      businessType: 'dairy',
      preferredScale: 'GROWING',
    });
    expect(larger.recommendations[0].slug).toBe('dairy');
    expect(larger.loanSummary.potentialLoan).toBe(900000);
  });

  it('returns GramSathi AI reply with understanding metadata and 2 follow-ups when AI_API_KEY is unset', async () => {
    const res = await generateAdvisoryReply({ message: 'Hello', language: 'en' });
    expect(res.source).toBe('gramsathi_ai');
    expect(res.model).toBe('GramSathi AI');
    expect(res.understood).toBeDefined();
    expect(res.suggestedFollowUps.length).toBe(2);
  });
});

describe('PDF Compliance Upgrades: Demographics, Purchasing Power, Budget SWOT & 5-10 km', () => {
  it('resolves district-level Census 2011 baseline and state fallback with purchasing-power multiplier', () => {
    const anand = resolveDemographicBaseline('Anand', 'Gujarat');
    expect(anand.level).toBe('DISTRICT');
    expect(anand.densityPerSqKm).toBe(711);
    expect(anand.purchasingPowerTier).toBe('HIGH');
    expect(anand.pricingMultiplier).toBeGreaterThan(1);

    const bihar = resolveDemographicBaseline('Unknown Village', 'Bihar');
    expect(bihar.level).toBe('STATE');
    expect(bihar.purchasingPowerTier).toBe('LOW');
    expect(bihar.pricingMultiplier).toBeLessThan(1);
  });

  it('returns SCA/CA application guidance for states', () => {
    const gj = getScaGuidanceForState('Gujarat');
    expect(gj.agencies).toContain('DIC');
  });

  it('computes 10 km market reach, budget-tailored SWOT, single-buyer risk and PP-adjusted pricing', async () => {
    const micro = await analyzeLocalMarket({
      locationName: 'Anand, Gujarat',
      radiusKm: 10,
      businessSlug: 'dairy',
      state: 'Gujarat',
      district: 'Anand',
      availableMargin: 10000, // ₹1L project -> MICRO
    });
    const large = await analyzeLocalMarket({
      locationName: 'Patna, Bihar',
      radiusKm: 5,
      businessSlug: 'dairy',
      state: 'Bihar',
      district: 'Patna',
      availableMargin: 200000, // ₹20L project -> LARGE
    });

    expect(micro.radiusKm).toBe(10);
    expect(micro.budgetTier).toBe('MICRO');
    expect(large.budgetTier).toBe('LARGE');
    expect(micro.demographics.estimatedHouseholdsInRadius).toBeGreaterThan(1000);
    expect(micro.swot.weaknesses[1].en).not.toBe(large.swot.weaknesses[1].en);
    expect(micro.singleBuyerDependencyRisk.en.toLowerCase()).toContain('single-buyer');
    expect(micro.pricingBenchmark.indicativeSellingPrice).toBeGreaterThan(
      large.pricingBenchmark.indicativeSellingPrice
    );
  });
});
