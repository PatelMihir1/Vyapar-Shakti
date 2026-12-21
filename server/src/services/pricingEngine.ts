import { env } from '../config/env.js';
import { BUSINESS_CATEGORIES } from '../data/seedData.js';
import { resolveDemographicBaseline } from '../data/demographicsData.js';

export interface ObservedPriceRecord {
  productName: string;
  unit: string;
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  marketLocation: string;
  source: string;
  date: string;
  priceType: 'LIVE' | 'HISTORICAL' | 'USER_ENTERED';
}

export interface LocalPricingInput {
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
}

const AGMARKNET_COMMODITY_MAP: Record<string, string> = {
  agriculture: 'Potato',
  'food-processing': 'Wheat',
  grocery: 'Onion',
};

/**
 * Built-in published reference price snapshot (Gujarat APMC / Amul published 2026 ranges).
 * Clearly marked HISTORICAL (never disguised as live API output) so offline demos stay honest & useful.
 */
const REFERENCE_PRICE_DATE = '2026-12-20';
const REFERENCE_MANDI_SNAPSHOT: Record<string, ObservedPriceRecord[]> = {
  dairy: [
    { productName: 'Amul Taaza (Toned Milk 3%)', unit: '₹/Litre', minPrice: 60, maxPrice: 62, avgPrice: 62, marketLocation: 'Gujarat Retail Ref.', source: 'GCMMF / Amul Published Rate Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Amul Gold (Full Cream 6%)', unit: '₹/Litre', minPrice: 76, maxPrice: 80, avgPrice: 80, marketLocation: 'Gujarat Retail Ref.', source: 'GCMMF / Amul Published Rate Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Buffalo Milk (Retail)', unit: '₹/Litre', minPrice: 78, maxPrice: 86, avgPrice: 84, marketLocation: 'Gujarat Retail Ref.', source: 'Published Regional Rate Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
  ],
  agriculture: [
    { productName: 'Wheat', unit: '₹/Quintal (100 kg)', minPrice: 2375, maxPrice: 3275, avgPrice: 2700, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Groundnut (Peanut)', unit: '₹/Quintal (100 kg)', minPrice: 6000, maxPrice: 9850, avgPrice: 7750, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Cotton (Kapas)', unit: '₹/Quintal (100 kg)', minPrice: 7800, maxPrice: 10025, avgPrice: 8900, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Potato', unit: '₹/Quintal (100 kg)', minPrice: 475, maxPrice: 2037, avgPrice: 1450, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
  ],
  'food-processing': [
    { productName: 'Wheat', unit: '₹/Quintal (100 kg)', minPrice: 2375, maxPrice: 3275, avgPrice: 2700, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Groundnut (Peanut)', unit: '₹/Quintal (100 kg)', minPrice: 6000, maxPrice: 9850, avgPrice: 7750, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
  ],
  grocery: [
    { productName: 'Onion', unit: '₹/Quintal (100 kg)', minPrice: 1030, maxPrice: 3800, avgPrice: 2100, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Potato', unit: '₹/Quintal (100 kg)', minPrice: 475, maxPrice: 2037, avgPrice: 1450, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
    { productName: 'Wheat', unit: '₹/Quintal (100 kg)', minPrice: 2375, maxPrice: 3275, avgPrice: 2700, marketLocation: 'Gujarat APMCs', source: 'AGMARKNET Gujarat Snapshot Ref.', date: REFERENCE_PRICE_DATE, priceType: 'HISTORICAL' },
  ],
};

/**
 * Optional official AGMARKNET / data.gov.in mandi price lookup (requires DATA_GOV_API_KEY).
 * Never scrapes websites and never fabricates live mandi prices.
 */
async function fetchAgmarknetPrices(
  businessSlug: string,
  state?: string,
  district?: string
): Promise<ObservedPriceRecord[]> {
  const commodity = AGMARKNET_COMMODITY_MAP[businessSlug];
  if (!env.dataGovApiKey || !commodity) return [];

  try {
    const params = new URLSearchParams({
      'api-key': env.dataGovApiKey,
      format: 'json',
      limit: '5',
      'filters[commodity]': commodity,
    });
    if (state) params.set('filters[state]', state);
    if (district) params.set('filters[district]', district);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(
      `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?${params.toString()}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      records?: Array<{
        commodity: string;
        market: string;
        district: string;
        min_price: string;
        max_price: string;
        modal_price: string;
        arrival_date: string;
      }>;
    };
    return (json.records || []).slice(0, 4).map((r) => ({
      productName: r.commodity,
      unit: '₹/Quintal (100 kg)',
      minPrice: Number(r.min_price) || 0,
      maxPrice: Number(r.max_price) || 0,
      avgPrice: Number(r.modal_price) || 0,
      marketLocation: `${r.market}, ${r.district}`,
      source: 'AGMARKNET (data.gov.in)',
      date: r.arrival_date || new Date().toISOString().slice(0, 10),
      priceType: 'LIVE' as const,
    }));
  } catch {
    return [];
  }
}

export async function analyzeLocalPricing(input: LocalPricingInput) {
  const cat = BUSINESS_CATEGORIES.find((c) => c.slug === input.businessSlug) || BUSINESS_CATEGORIES[0];
  const demo = resolveDemographicBaseline(input.district, input.state);

  const purchaseCost = Math.max(0, Number(input.purchaseCost) || 0);
  const transport = Math.max(0, Number(input.transportCost) || 0);
  const packaging = Math.max(0, Number(input.packagingCost) || 0);
  const storage = Math.max(0, Number(input.storageCost) || 0);
  const labour = Math.max(0, Number(input.labourCost) || 0);
  const other = Math.max(0, Number(input.otherCost) || 0);
  const landedUnitCost = Math.round((purchaseCost + transport + packaging + storage + labour + other) * 100) / 100;
  const desiredMarginPct = Math.min(80, Math.max(5, Number(input.desiredMarginPct) || 25));

  const userObs: ObservedPriceRecord[] = (input.userObservedPrices || [])
    .filter((p) => p.price > 0 && p.name.trim())
    .map((p) => ({
      productName: p.name.trim(),
      unit: p.unit || 'unit',
      minPrice: p.price,
      maxPrice: p.price,
      avgPrice: p.price,
      marketLocation: input.district || input.state || 'Local shop',
      source: 'User-entered local shop price',
      date: new Date().toISOString().slice(0, 10),
      priceType: 'USER_ENTERED' as const,
    }));

  const agmarknetPrices = await fetchAgmarknetPrices(cat.slug, input.state, input.district);
  const referencePrices = agmarknetPrices.length === 0 ? (REFERENCE_MANDI_SNAPSHOT[cat.slug] || []) : [];
  const allObservedPrices = [...agmarknetPrices, ...referencePrices, ...userObs];

  // Only average user prices that match the primary unit (never mix incompatible units!)
  const targetUnit = (input.unit || 'unit').toLowerCase();
  const comparableUser = userObs.filter((u) => u.unit.toLowerCase() === targetUnit);
  const observedCompetitorAvg =
    comparableUser.length > 0
      ? Math.round((comparableUser.reduce((s, p) => s + p.avgPrice, 0) / comparableUser.length) * 100) / 100
      : null;

  const costPlusPrice = landedUnitCost > 0 ? landedUnitCost / (1 - desiredMarginPct / 100) : cat.defaultSellingPrice;
  const ppAdjusted = costPlusPrice * (0.9 + 0.1 * demo.pricingMultiplier);
  const blendedStandard = observedCompetitorAvg
    ? Math.round(ppAdjusted * 0.6 + observedCompetitorAvg * 0.4)
    : Math.round(ppAdjusted);

  const economyPrice = Math.max(Math.ceil(landedUnitCost * 1.05), Math.round(blendedStandard * 0.9));
  const standardPrice = Math.max(Math.ceil(landedUnitCost * 1.1), blendedStandard);
  const premiumPrice = Math.round(standardPrice * 1.18);

  // Margin & competitor comparison metrics (transparently computed)
  const grossMarginAmount = Math.round((standardPrice - purchaseCost) * 100) / 100;
  const grossMarginPct = standardPrice > 0 ? Math.round(((standardPrice - purchaseCost) / standardPrice) * 1000) / 10 : 0;
  const netMarginAmount = Math.round((standardPrice - landedUnitCost) * 100) / 100;
  const netMarginPct = standardPrice > 0 ? Math.round(((standardPrice - landedUnitCost) / standardPrice) * 1000) / 10 : 0;
  const competitorPriceGapPct =
    observedCompetitorAvg && observedCompetitorAvg > 0
      ? Math.round(((standardPrice - observedCompetitorAvg) / observedCompetitorAvg) * 1000) / 10
      : null;

  // Market Size Estimation (TAM / SAM / Initial Realistic Segment)
  const hh = Math.max(0, Math.round(input.addressableHouseholds || 1500));
  const monthlyUnitsPerHH = input.monthlyConsumptionUnits && input.monthlyConsumptionUnits > 0 ? input.monthlyConsumptionUnits : 4;
  const tamMonthlyValue = Math.round(hh * monthlyUnitsPerHH * standardPrice);
  const samMonthlyValue = Math.round(tamMonthlyValue * 0.35); // Reachable serviceable segment
  const potentialCustomers = input.potentialCustomers && input.potentialCustomers > 0
    ? input.potentialCustomers
    : Math.round(hh * 0.1);
  const initialMonthlyDemandUnits = Math.round(potentialCustomers * monthlyUnitsPerHH);
  const initialMonthlySalesOpportunity = Math.round(initialMonthlyDemandUnits * standardPrice);

  return {
    productName: input.productName || cat.name.en,
    unit: input.unit || 'unit',
    isEstimateOnly: agmarknetPrices.length === 0 && comparableUser.length === 0,
    costBreakdown: {
      purchaseCost,
      transport,
      packaging,
      storage,
      labour,
      other,
      landedUnitCost,
      desiredMarginPct,
    },
    margins: {
      grossMarginAmount,
      grossMarginPct,
      netMarginAmount,
      netMarginPct,
      competitorPriceGapPct,
    },
    pricingRecommendation: {
      en:
        competitorPriceGapPct !== null
          ? competitorPriceGapPct > 8
            ? `Suggested price is ${competitorPriceGapPct}% above user-entered local shops — justify with quality/delivery or start near Economy.`
            : competitorPriceGapPct < -8
            ? `Suggested price is ${Math.abs(competitorPriceGapPct)}% below local shops — ensure costs (transport/storage) are fully covered.`
            : 'Suggested price aligns closely with user-entered local shop rates.'
          : 'Estimated price based on your landed cost + desired margin + regional purchasing power. Verify against 3 local shops before launch.',
      hi:
        competitorPriceGapPct !== null
          ? competitorPriceGapPct > 8
            ? `सुझाया दाम स्थानीय दुकानों से ${competitorPriceGapPct}% अधिक है — बेहतर गुणवत्ता/डिलीवरी दें या किफायती दाम से शुरुआत करें।`
            : competitorPriceGapPct < -8
            ? `सुझाया दाम स्थानीय दुकानों से ${Math.abs(competitorPriceGapPct)}% कम है — ढुलाई व अन्य खर्च पूरे होने की जाँच कर लें।`
            : 'सुझाया दाम आपकी दर्ज स्थानीय दुकानों के लगभग बराबर है।'
          : 'यह अनुमानित दाम आपकी लागत, लक्ष्य मुनाफे व क्षेत्रीय क्रय शक्ति पर आधारित है। 3 स्थानीय दुकानों से भाव मिलाएं।',
      gu:
        competitorPriceGapPct !== null
          ? competitorPriceGapPct > 8
            ? `સૂચવેલ ભાવ સ્થાનિક દુકાનોથી ${competitorPriceGapPct}% વધુ છે — ગુણવત્તા/ડિલિવરી આપો અથવા સસ્તા ભાવથી શરૂ કરો.`
            : competitorPriceGapPct < -8
            ? `સૂચવેલ ભાવ સ્થાનિક દુકાનોથી ${Math.abs(competitorPriceGapPct)}% ઓછો છે — બધા ખર્ચ કવર થાય છે કે નહીં તે તપાસો.`
            : 'સૂચવેલ ભાવ સ્થાનિક દુકાનોની લગભગ બરાબર છે.'
          : 'આ અંદાજિત ભાવ તમારી કુલ પડતર, નફાના લક્ષ્ય અને પ્રાદેશિક ખરીદ શક્તિ પર આધારિત છે. 3 સ્થાનિક દુકાનોમાં ચકાસો.',
    },
    observedPrices: allObservedPrices,
    observedPriceStats: comparableUser.length
      ? {
          min: Math.min(...comparableUser.map((u) => u.minPrice)),
          max: Math.max(...comparableUser.map((u) => u.maxPrice)),
          avg: observedCompetitorAvg,
          count: comparableUser.length,
        }
      : null,
    agmarknetStatus: env.dataGovApiKey
      ? agmarknetPrices.length > 0
        ? 'LIVE_DATA_LOADED'
        : 'REFERENCE_SNAPSHOT'
      : referencePrices.length > 0
      ? 'REFERENCE_SNAPSHOT'
      : 'USER_INPUT_ONLY',
    recommendedPricing: {
      economy: {
        price: economyPrice,
        reason: {
          en: 'Competitive entry price just above landed cost to attract price-sensitive buyers.',
          hi: 'किफायती प्रवेश मूल्य — लागत से थोड़ा ऊपर ताकि नए ग्राहक जल्दी जुड़ें।',
          gu: 'નવા ગ્રાહકોને આકર્ષવા માટે ખર્ચથી થોડો ઉપરનો સ્પર્ધાત્મક ભાવ.',
        },
      },
      standard: {
        price: standardPrice,
        reason: {
          en: `Balanced price combining landed cost (${landedUnitCost}), ${desiredMarginPct}% margin target, ${demo.purchasingPowerTier} PP tier${observedCompetitorAvg ? ' and observed local prices' : ''}.`,
          hi: `संतुलित उचित दाम — कुल लागत (₹${landedUnitCost}), लक्ष्य मार्जिन (${desiredMarginPct}%) व क्षेत्रीय क्रय शक्ति (${demo.purchasingPowerTier}) पर आधारित।`,
          gu: `સંતુલિત શ્રેષ્ઠ ભાવ — કુલ ખર્ચ (₹${landedUnitCost}), માર્જિન (${desiredMarginPct}%) અને પ્રાદેશિક ખરીદ શક્તિ (${demo.purchasingPowerTier}) મુજબ.`,
        },
      },
      premium: {
        price: premiumPrice,
        reason: {
          en: 'Value-added price for clean packaging, doorstep delivery, or guaranteed quality.',
          hi: 'बेहतर पैकिंग, घर डिलीवरी या उच्च गुणवत्ता के साथ प्रीमियम मूल्य।',
          gu: 'સ્વચ્છ પેકિંગ, હોમ ડિલિવરી કે સારી ગુણવત્તા માટે પ્રીમિયમ ભાવ.',
        },
      },
    },
    marketSize: {
      addressableHouseholds: hh,
      totalAddressableMarketMonthly: tamMonthlyValue,
      serviceableMarketMonthly: samMonthlyValue,
      initialCustomerSegment: potentialCustomers,
      initialMonthlyDemandUnits,
      estimatedMonthlySalesOpportunity: initialMonthlySalesOpportunity,
      disclaimer: {
        en: 'Estimated market size is NOT guaranteed revenue. Capture depends on quality, trust, pricing and competition.',
        hi: 'कुल बाजार मूल्य आपकी पक्की कमाई नहीं है। बिक्री आपकी गुणवत्ता, दाम और भरोसे पर निर्भर करेगी।',
        gu: 'અંદાજિત બજાર મૂલ્ય તમારી પાક્કી આવક નથી. વેચાણ ગુણવત્તા અને વિશ્વાસ પર નિર્ભર છે.',
      },
    },
    provenance: {
      source: agmarknetPrices.length > 0
        ? 'AGMARKNET (live) + User entries + Cost-plus model'
        : referencePrices.length > 0
        ? 'Published Reference Snapshot (2026) + User entries + Cost-plus model'
        : 'Cost-plus + Census/PP tier + User entries',
      collectionDate: REFERENCE_PRICE_DATE,
      category: agmarknetPrices.length > 0 ? 'VERIFIED_DATA' : userObs.length > 0 ? 'USER_PROVIDED' : referencePrices.length > 0 ? 'HISTORICAL_DATA' : 'MODEL_ESTIMATE',
    },
  };
}
