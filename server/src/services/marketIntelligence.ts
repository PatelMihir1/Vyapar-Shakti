import { BUSINESS_CATEGORIES } from '../data/seedData.js';
import { resolveDemographicBaseline } from '../data/demographicsData.js';
import { BusinessCategoryItem, Language } from '../types/domain.js';
import { calculateLoanDetails } from './financeEngine.js';

export type ProvenanceLabel =
  | 'VERIFIED_DATA'
  | 'USER_PROVIDED'
  | 'HISTORICAL_DATA'
  | 'MODEL_ESTIMATE'
  | 'UNAVAILABLE_DATA';

export interface ProvenanceMeta {
  source: string;
  collectionDate: string;
  category: ProvenanceLabel;
  verificationStatus: 'VERIFIED' | 'PARTIAL' | 'UNVERIFIED' | 'ESTIMATED' | 'MISSING';
  estimationMethod: string;
  confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface CustomerSegmentDef {
  id: string;
  label: { en: string; hi: string; gu: string };
  defaultParticipationPct: number;
  monthlyConsumptionUnits: number;
  unitLabel: { en: string; hi: string; gu: string };
}

export const CATEGORY_SEGMENTS: Record<string, CustomerSegmentDef[]> = {
  dairy: [
    { id: 'milk-consumers', label: { en: 'Milk-consuming households', hi: 'दूध उपयोग करने वाले परिवार', gu: 'દૂધ વાપરતા પરિવારો' }, defaultParticipationPct: 12, monthlyConsumptionUnits: 25, unitLabel: { en: 'litres/mo', hi: 'लीटर/माह', gu: 'લિટર/મહિનો' } },
    { id: 'milk-producers', label: { en: 'Milk-producing households (suppliers)', hi: 'दूध उत्पादक परिवार', gu: 'દૂધ ઉત્પાદક પરિવારો' }, defaultParticipationPct: 6, monthlyConsumptionUnits: 4, unitLabel: { en: 'visits/mo', hi: 'बार/माह', gu: 'વખત/મહિનો' } },
    { id: 'tea-hotels', label: { en: 'Nearby tea shops, hotels & dhabas', hi: 'चाय दुकान, होटल व ढाबे', gu: 'ચાની દુકાનો અને હોટલ' }, defaultParticipationPct: 1.2, monthlyConsumptionUnits: 45, unitLabel: { en: 'litres/mo', hi: 'लीटर/माह', gu: 'લિટર/મહિનો' } },
  ],
  agriculture: [
    { id: 'farmers', label: { en: 'Farming households', hi: 'किसान परिवार', gu: 'ખેડૂત પરિવારો' }, defaultParticipationPct: 18, monthlyConsumptionUnits: 3, unitLabel: { en: 'orders/mo', hi: 'ऑर्डर/माह', gu: 'ઓર્ડર/મહિનો' } },
    { id: 'landowners', label: { en: 'Agricultural landowners', hi: 'भूमि मालिक किसान', gu: 'જમીન માલિક ખેડૂતો' }, defaultParticipationPct: 10, monthlyConsumptionUnits: 2, unitLabel: { en: 'orders/mo', hi: 'ऑर्डर/माह', gu: 'ઓર્ડર/મહિનો' } },
    { id: 'tractor-owners', label: { en: 'Tractor & equipment service users', hi: 'ट्रैक्टर व उपकरण उपयोगकर्ता', gu: 'ટ્રેક્ટર અને સાધન વપરાશકર્તાઓ' }, defaultParticipationPct: 2.5, monthlyConsumptionUnits: 2, unitLabel: { en: 'services/mo', hi: 'सेवा/माह', gu: 'સેવા/મહિનો' } },
  ],
  grocery: [
    { id: 'regular-hh', label: { en: 'Regular village households', hi: 'नियमित ग्रामीण परिवार', gu: 'નિયમિત ગ્રામીણ પરિવારો' }, defaultParticipationPct: 15, monthlyConsumptionUnits: 8, unitLabel: { en: 'baskets/mo', hi: 'खरीद/माह', gu: 'ખરીદી/મહિનો' } },
    { id: 'nearby-hamlets', label: { en: 'Neighbouring hamlet families', hi: 'आसपास के गाँव के परिवार', gu: 'નજીકના નાના ગામના પરિવારો' }, defaultParticipationPct: 6, monthlyConsumptionUnits: 4, unitLabel: { en: 'baskets/mo', hi: 'खरीद/माह', gu: 'ખરીદી/મહિનો' } },
    { id: 'small-retailers', label: { en: 'Small resellers / stalls', hi: 'छोटे स्टॉल व दुकानदार', gu: 'નાના સ્ટોલ અને દુકાનદારો' }, defaultParticipationPct: 1, monthlyConsumptionUnits: 6, unitLabel: { en: 'restocks/mo', hi: 'बार/माह', gu: 'વખત/મહિનો' } },
  ],
  tailoring: [
    { id: 'households', label: { en: 'Families needing stitching / alterations', hi: 'सिलाई व मरम्मत कराने वाले परिवार', gu: 'સિલાઈ-રિપેર કરાવતા પરિવારો' }, defaultParticipationPct: 8, monthlyConsumptionUnits: 1.2, unitLabel: { en: 'garments/mo', hi: 'कपड़े/माह', gu: 'કપડાં/મહિનો' } },
    { id: 'school-uniforms', label: { en: 'School-going children families', hi: 'स्कूल यूनिफॉर्म वाले परिवार', gu: 'સ્કૂલ યુનિફોર્મ વાળા પરિવારો' }, defaultParticipationPct: 5, monthlyConsumptionUnits: 0.4, unitLabel: { en: 'sets/mo', hi: 'सेट/माह', gu: 'સેટ/મહિનો' } },
  ],
  poultry: [
    { id: 'egg-hh', label: { en: 'Egg / meat consuming households', hi: 'अंडा / पोल्ट्री उपयोग परिवार', gu: 'ઈંડા / પોલ્ટ્રી વાપરતા પરિવારો' }, defaultParticipationPct: 9, monthlyConsumptionUnits: 4, unitLabel: { en: 'trays/kg/mo', hi: 'ट्रे/किग्रा/माह', gu: 'ટ્રે/કિલો/મહિનો' } },
    { id: 'hotels', label: { en: 'Local eateries & wholesalers', hi: 'होटल व थोक खरीदार', gu: 'હોટલ અને જથ્થાબંધ વેપારીઓ' }, defaultParticipationPct: 0.8, monthlyConsumptionUnits: 20, unitLabel: { en: 'units/mo', hi: 'यूनिट/माह', gu: 'યુનિટ/મહિનો' } },
  ],
  'food-processing': [
    { id: 'hh-spices', label: { en: 'Households buying flour / spices / pickles', hi: 'आटा / मसाला / अचार खरीदने वाले परिवार', gu: 'લોટ / મસાલા / અથાણાં વાપરતા પરિવારો' }, defaultParticipationPct: 12, monthlyConsumptionUnits: 3, unitLabel: { en: 'packs/mo', hi: 'पैक/माह', gu: 'પેક/મહિનો' } },
    { id: 'shops', label: { en: 'Local kirana & catering buyers', hi: 'किराना दुकान व कैटरर्स', gu: 'કરિયાણા દુકાન અને કેટરર્સ' }, defaultParticipationPct: 1, monthlyConsumptionUnits: 12, unitLabel: { en: 'packs/mo', hi: 'पैक/माह', gu: 'પેક/મહિનો' } },
  ],
};

function getSegmentsForCategory(slug: string): CustomerSegmentDef[] {
  return (
    CATEGORY_SEGMENTS[slug] || [
      { id: 'core-hh', label: { en: 'Core local households', hi: 'स्थानीय मुख्य परिवार', gu: 'સ્થાનિક મુખ્ય પરિવારો' }, defaultParticipationPct: 8, monthlyConsumptionUnits: 2.5, unitLabel: { en: 'visits/mo', hi: 'बार/माह', gu: 'વખત/મહિનો' } },
      { id: 'nearby-villages', label: { en: 'Nearby village visitors', hi: 'आसपास के गाँवों के ग्राहक', gu: 'નજીકના ગામોના ગ્રાહકો' }, defaultParticipationPct: 4, monthlyConsumptionUnits: 1.5, unitLabel: { en: 'visits/mo', hi: 'बार/माह', gu: 'વખત/મહિનો' } },
    ]
  );
}

export function buildCustomerSegmentation(input: {
  businessSlug: string;
  households: number;
  householdSource: ProvenanceLabel;
  participationOverridePct?: number;
  monthlyConsumptionOverride?: number;
}) {
  const safeHH = Math.max(0, Math.round(input.households || 0));
  const defs = getSegmentsForCategory(input.businessSlug);

  const segments = defs.map((d, idx) => {
    const participationPct =
      idx === 0 && input.participationOverridePct && input.participationOverridePct > 0
        ? Math.min(100, input.participationOverridePct)
        : d.defaultParticipationPct;
    const monthlyUnits =
      idx === 0 && input.monthlyConsumptionOverride && input.monthlyConsumptionOverride > 0
        ? input.monthlyConsumptionOverride
        : d.monthlyConsumptionUnits;
    const potentialCustomers = Math.round((safeHH * participationPct) / 100);
    const estMonthlyDemandUnits = Math.round(potentialCustomers * monthlyUnits);
    return {
      id: d.id,
      label: d.label,
      relevantHouseholds: safeHH,
      participationPct,
      potentialCustomers,
      monthlyConsumptionUnits: monthlyUnits,
      unitLabel: d.unitLabel,
      estMonthlyDemandUnits,
      formula: `${safeHH} × ${participationPct}% = ${potentialCustomers} potential customers × ${monthlyUnits} = ${estMonthlyDemandUnits} units/mo`,
      provenance: {
        source: input.householdSource === 'USER_PROVIDED' ? 'User-provided household count + editable participation assumption' : 'Historical Census 2011 baseline + editable participation assumption',
        collectionDate: new Date().toISOString().slice(0, 10),
        category: 'MODEL_ESTIMATE' as ProvenanceLabel,
        verificationStatus: 'ESTIMATED' as const,
        estimationMethod: 'Relevant Households × Participation Rate × Monthly Consumption',
        confidenceLevel: input.householdSource === 'USER_PROVIDED' ? ('MEDIUM' as const) : ('LOW' as const),
      },
    };
  });

  const totalPotentialCustomers = segments.reduce((sum, s) => sum + s.potentialCustomers, 0);
  const totalEstMonthlyDemandUnits = segments.reduce((sum, s) => sum + s.estMonthlyDemandUnits, 0);

  return {
    segments,
    totalPotentialCustomers,
    totalEstMonthlyDemandUnits,
    note: {
      en: 'Potential customers are editable model estimates — NOT confirmed buyers.',
      hi: 'संभावित ग्राहक एक संपादन योग्य अनुमान है — यह पक्के ग्राहकों की गारंटी नहीं है।',
      gu: 'સંભવિત ગ્રાહકો એ અંદાજ છે — પાક્કા ગ્રાહકોની ગેરંટી નથી.',
    },
  };
}

export interface OpportunityFactor {
  id: string;
  label: { en: string; hi: string; gu: string };
  score: number;
  maxScore: number;
  reason: { en: string; hi: string; gu: string };
}

export function scoreBusinessOpportunity(input: {
  cat: BusinessCategoryItem;
  availableMargin: number;
  district?: string;
  state?: string;
  mappedCompetitorCount: number;
  manualCompetitorCount: number;
  settlementCount: number;
  hasSpace?: boolean;
  osmAvailable: boolean;
}) {
  const demo = resolveDemographicBaseline(input.district, input.state);
  const loan = calculateLoanDetails({ availableMargin: Math.max(0, input.availableMargin || 0) });
  const projectCost = loan.projectCost;
  const totalKnownComp = input.mappedCompetitorCount + input.manualCompetitorCount;

  // 1. Demand Potential (0-25)
  const demandScore = input.cat.demandLevel === 'HIGH' ? 21 : input.cat.demandLevel === 'MEDIUM' ? 15 : 10;

  // 2. Competition Intensity (0-20) — conservative if OSM offline (never inflate score!)
  let compScore = 10;
  let compReasonEn = 'Map directory unavailable — neutral conservative score until locally verified.';
  let compReasonHi = 'नक्शा डेटा अनुपलब्ध — स्थानीय पुष्टि तक मध्यम स्कोर।';
  let compReasonGu = 'નકશા ડેટા ઉપલબ્ધ નથી — સ્થાનિક તપાસ સુધી મધ્યમ સ્કોર.';
  if (input.osmAvailable || input.manualCompetitorCount > 0) {
    if (totalKnownComp === 0) {
      compScore = 16; // Not 20! Absence of mapped shops != proof of zero competition
      compReasonEn = 'Zero mapped competitors found — potential opportunity, requires physical verification.';
      compReasonHi = 'नक्शे पर कोई प्रतिस्पर्धी नहीं मिला — जांचने योग्य अवसर (प्रत्यक्ष पुष्टि करें)।';
      compReasonGu = 'નકશા પર કોઈ હરીફ મળ્યો નથી — સ્થાનિક તપાસ જરૂરી.';
    } else if (totalKnownComp <= 3) {
      compScore = 14;
      compReasonEn = `${totalKnownComp} known competitor(s) — moderate/low mapped supply.`;
      compReasonHi = `${totalKnownComp} ज्ञात प्रतिस्पर्धी — कम/मध्यम प्रतिस्पर्धा।`;
      compReasonGu = `${totalKnownComp} જાણીતા હરીફો — ઓછી/મધ્યમ હરીફાઈ.`;
    } else if (totalKnownComp <= 7) {
      compScore = 9;
      compReasonEn = `${totalKnownComp} known competitors — differentiation needed.`;
      compReasonHi = `${totalKnownComp} ज्ञात प्रतिस्पर्धी — अलग सेवा/कीमत ज़रूरी।`;
      compReasonGu = `${totalKnownComp} જાણીતા હરીફો — અલગ ઓળખ જરૂરી.`;
    } else {
      compScore = 5;
      compReasonEn = `${totalKnownComp} known competitors — crowded local market.`;
      compReasonHi = `${totalKnownComp} ज्ञात प्रतिस्पर्धी — अधिक प्रतिस्पर्धा।`;
      compReasonGu = `${totalKnownComp} જાણીતા હરીફો — વધુ હરીફાઈ.`;
    }
  }

  // 3. Purchasing Power (0-15)
  const ppScore = demo.purchasingPowerTier === 'HIGH' ? 13 : demo.purchasingPowerTier === 'MEDIUM' ? 10 : 7;

  // 4. Accessibility (0-15)
  const accessScore = Math.min(15, 7 + Math.min(6, input.settlementCount) + (input.hasSpace ? 2 : 0));

  // 5. Investment Affordability (0-15)
  let investScore = 6;
  if (projectCost >= input.cat.minInvestment && projectCost <= input.cat.maxInvestment) investScore = 14;
  else if (projectCost >= input.cat.minInvestment * 0.75) investScore = 10;
  else investScore = 4;

  // 6. Seasonal Stability (0-10)
  const seasonScore = input.cat.seasonalityRisk === 'LOW' ? 9 : input.cat.seasonalityRisk === 'MEDIUM' ? 6 : 4;

  const factors: OpportunityFactor[] = [
    {
      id: 'demand',
      label: { en: 'Demand Potential', hi: 'मांग क्षमता', gu: 'માંગ ક્ષમતા' },
      score: demandScore,
      maxScore: 25,
      reason: {
        en: `${input.cat.demandLevel} rural baseline demand for ${input.cat.name.en}.`,
        hi: `${input.cat.name.hi} के लिए ग्रामीण मांग ${input.cat.demandLevel === 'HIGH' ? 'अधिक' : 'मध्यम'} है।`,
        gu: `${input.cat.name.gu} માટે ગ્રામીણ માંગ ${input.cat.demandLevel === 'HIGH' ? 'વધુ' : 'મધ્યમ'} છે.`,
      },
    },
    {
      id: 'competition',
      label: { en: 'Competition Balance', hi: 'प्रतिस्पर्धा संतुलन', gu: 'હરીફાઈ સંતુલન' },
      score: compScore,
      maxScore: 20,
      reason: { en: compReasonEn, hi: compReasonHi, gu: compReasonGu },
    },
    {
      id: 'purchasing-power',
      label: { en: 'Purchasing Power', hi: 'क्रय शक्ति', gu: 'ખરીદ શક્તિ' },
      score: ppScore,
      maxScore: 15,
      reason: {
        en: `${demo.label}: ${demo.purchasingPowerTier} regional income tier (${demo.pricingMultiplier}×).`,
        hi: `${demo.label}: क्षेत्रीय आय स्तर ${demo.purchasingPowerTier} (${demo.pricingMultiplier}×)।`,
        gu: `${demo.label}: પ્રાદેશિક આવક સ્તર ${demo.purchasingPowerTier} (${demo.pricingMultiplier}×).`,
      },
    },
    {
      id: 'accessibility',
      label: { en: 'Accessibility', hi: 'पहुँच व बाजार जुड़ाव', gu: 'પહોંચ અને બજાર જોડાણ' },
      score: accessScore,
      maxScore: 15,
      reason: {
        en: `${input.settlementCount} mapped nearby village(s)/town(s); space ${input.hasSpace ? 'available' : 'to arrange'}.`,
        hi: `${input.settlementCount} आसपास के दर्ज गाँव/कस्बे; जगह ${input.hasSpace ? 'उपलब्ध' : 'व्यवस्था करनी है'}।`,
        gu: `${input.settlementCount} નજીકના ગામ; જગ્યા ${input.hasSpace ? 'ઉપલબ્ધ' : 'વ્યવસ્થા કરવાની છે'}.`,
      },
    },
    {
      id: 'affordability',
      label: { en: 'Investment Fit', hi: 'पूंजी अनुकूलता', gu: 'મૂડી અનુકૂળતા' },
      score: investScore,
      maxScore: 15,
      reason: {
        en: `Est. project ₹${projectCost.toLocaleString('en-IN')} vs typical range ₹${input.cat.minInvestment.toLocaleString('en-IN')}–₹${input.cat.maxInvestment.toLocaleString('en-IN')}.`,
        hi: `आपकी परियोजना लागत ₹${projectCost.toLocaleString('en-IN')} बनाम सामान्य सीमा ₹${input.cat.minInvestment.toLocaleString('en-IN')}–₹${input.cat.maxInvestment.toLocaleString('en-IN')}।`,
        gu: `તમારો પ્રોજેક્ટ ખર્ચ ₹${projectCost.toLocaleString('en-IN')} vs સામાન્ય રેન્જ ₹${input.cat.minInvestment.toLocaleString('en-IN')}–₹${input.cat.maxInvestment.toLocaleString('en-IN')}.`,
      },
    },
    {
      id: 'stability',
      label: { en: 'Seasonal Stability', hi: 'मौसमी स्थिरता', gu: 'મોસમી સ્થિરતા' },
      score: seasonScore,
      maxScore: 10,
      reason: {
        en: `${input.cat.seasonalityRisk} seasonal fluctuation risk.`,
        hi: `मौसमी उतार-चढ़ाव जोखिम: ${input.cat.seasonalityRisk}।`,
        gu: `મોસમી ફેરફાર જોખમ: ${input.cat.seasonalityRisk}.`,
      },
    },
  ];

  const totalScore = factors.reduce((s, f) => s + f.score, 0);
  const missingInformation: { en: string; hi: string; gu: string }[] = [];
  if (!input.osmAvailable) {
    missingInformation.push({
      en: 'Live OpenStreetMap competitor directory unavailable.',
      hi: 'लाइव OpenStreetMap दुकान सूची उपलब्ध नहीं थी।',
      gu: 'લાઈવ OpenStreetMap દુકાનોની યાદી ઉપલબ્ધ નથી.',
    });
  }
  if (demo.level !== 'DISTRICT') {
    missingInformation.push({
      en: 'Exact district/village Census count unavailable (using state average).',
      hi: 'सटीक जिला/गाँव जनगणना अनुपलब्ध (राज्य औसत उपयोग हुआ)।',
      gu: 'ચોક્કસ જિલ્લા/ગામની વસ્તી ઉપલબ્ધ નથી (રાજ્ય સરેરાશ).',
    });
  }
  if (input.manualCompetitorCount === 0) {
    missingInformation.push({
      en: 'No user-verified local competitors added yet.',
      hi: 'अभी उपयोगकर्ता द्वारा सत्यापित स्थानीय दुकान नहीं जोड़ी गई।',
      gu: 'હજી વપરાશકર્તા ચકાસાયેલ સ્થાનિક દુકાન ઉમેરી નથી.',
    });
  }

  const confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW' =
    missingInformation.length === 0 ? 'HIGH' : missingInformation.length === 1 ? 'MEDIUM' : 'LOW';

  return {
    scoreOutOf100: Math.max(0, Math.min(100, totalScore)),
    factors,
    confidenceLevel,
    missingInformation,
    mainAssumptions: [
      {
        en: 'Absence of mapped businesses does NOT prove zero local competition — verify in person.',
        hi: 'नक्शे पर दुकान न दिखने का अर्थ यह नहीं कि प्रतिस्पर्धा नहीं है — प्रत्यक्ष पुष्टि करें।',
        gu: 'નકશા પર દુકાન ન દેખાવાનો અર્થ એ નથી કે હરીફાઈ નથી — જાતે ચકાસો.',
      },
      {
        en: 'District/state Census 2011 density and MSME benchmarks are indicative historical baselines.',
        hi: 'Census 2011 घनत्व और MSME आंकड़े केवल अनुमानित ऐतिहासिक आधार हैं।',
        gu: 'Census 2011 ઘનતા અને MSME આંકડા માત્ર ઐતિહાસિક અંદાજ છે.',
      },
    ],
    detectedSignals: [
      totalKnownComp === 0
        ? {
            en: 'No mapped similar business found in current search area — Potential opportunity — requires local verification.',
            hi: 'खोज दायरे में ऐसी कोई दुकान मैप पर नहीं मिली — संभावित अवसर, स्थानीय पुष्टि ज़रूरी।',
            gu: 'શોધ વિસ્તારમાં આવી દુકાન નકશા પર મળી નથી — સંભવિત તક, સ્થાનિક તપાસ જરૂરી.',
          }
        : {
            en: `${totalKnownComp} mapped/entered similar business(es) — investigate product/service gap before launch.`,
            hi: `${totalKnownComp} मिलती-जुलती दुकानें मिलीं — सेवा या पैकिंग में अंतर ढूंढकर शुरुआत करें।`,
            gu: `${totalKnownComp} સમાન દુકાનો મળી — સેવા કે પેકિંગમાં તફાવત રાખો.`,
          },
      input.settlementCount > 0
        ? {
            en: `${input.settlementCount} nearby village/town settlement(s) identified for delivery/distribution — Potential opportunity — requires local verification.`,
            hi: `आसपास के ${input.settlementCount} गाँव/कस्बों में डिलीवरी या सप्लाई का संभावित अवसर — स्थानीय पुष्टि ज़रूरी।`,
            gu: `નજીકના ${input.settlementCount} ગામોમાં ડિલિવરી/સપ્લાયની સંભવિત તક — સ્થાનિક તપાસ જરૂરી.`,
          }
        : {
            en: 'Nearby hamlet distribution potential — map weekly haats and feeder roads locally.',
            hi: 'आसपास के मजरों/साप्ताहिक हाट तक डिलीवरी की संभावना जाँचें।',
            gu: 'નજીકના ગામો અને અઠવાડિક હાટમાં વેચાણની શક્યતા તપાસો.',
          },
    ],
  };
}

export function getTop3OpportunitiesForLocation(input: {
  availableMargin: number;
  district?: string;
  state?: string;
  hasSpace?: boolean;
  mappedCompetitorCount?: number;
  manualCompetitorCount?: number;
  settlementCount?: number;
  osmAvailable?: boolean;
}) {
  const ranked = BUSINESS_CATEGORIES.map((cat) => {
    const opp = scoreBusinessOpportunity({
      cat,
      availableMargin: input.availableMargin,
      district: input.district,
      state: input.state,
      mappedCompetitorCount: input.mappedCompetitorCount ?? 0,
      manualCompetitorCount: input.manualCompetitorCount ?? 0,
      settlementCount: input.settlementCount ?? 0,
      hasSpace: input.hasSpace,
      osmAvailable: input.osmAvailable ?? false,
    });
    return {
      slug: cat.slug,
      name: cat.name,
      imagePath: cat.imagePath,
      investmentRange: { min: cat.minInvestment, max: cat.maxInvestment },
      scoreOutOf100: opp.scoreOutOf100,
      confidenceLevel: opp.confidenceLevel,
      whyItMightWork: cat.sampleBusinesses[0].advantages[0],
      majorRisk: cat.sampleBusinesses[0].risks[0],
      verifyFirst: opp.missingInformation[0] || {
        en: 'Confirm real prices and customer footfall at 3 nearby shops.',
        hi: 'पास की 3 दुकानों में असली दाम और ग्राहक भीड़ की पुष्टि करें।',
        gu: 'નજીકની 3 દુકાનોમાં સાચા ભાવ અને ગ્રાહક ભીડ તપાસો.',
      },
      factors: opp.factors,
    };
  });
  ranked.sort((a, b) => b.scoreOutOf100 - a.scoreOutOf100);
  return ranked.slice(0, 3);
}
