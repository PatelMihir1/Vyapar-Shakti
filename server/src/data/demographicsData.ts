/**
 * Official Public Baseline Dataset:
 * - Population density figures sourced from Census of India 2011 (approximate rounded district/state baselines)
 * - State purchasing-power tiers derived from MoSPI / RBI State Domestic Product per-capita public bands
 * - Explicitly labeled as historical/baseline public estimates — NOT live village census!
 * Users should always verify exact village household counts with their Gram Panchayat.
 */

export interface DemographicBaseline {
  level: 'DISTRICT' | 'STATE';
  label: string;
  densityPerSqKm: number;
  ruralSharePct: number;
  purchasingPowerTier: 'LOW' | 'MEDIUM' | 'HIGH';
  pricingMultiplier: number; // relative to national rural MSME baseline (1.0)
  sourceLabel: string;
  sourceDate: string;
}

export const DISTRICT_DENSITY_2011: Record<string, { density: number; ruralPct: number; state: string }> = {
  // Gujarat (state density ~308)
  ahmedabad: { density: 890, ruralPct: 16, state: 'Gujarat' },
  anand: { density: 711, ruralPct: 70, state: 'Gujarat' },
  surat: { density: 1376, ruralPct: 20, state: 'Gujarat' },
  vadodara: { density: 552, ruralPct: 50, state: 'Gujarat' },
  rajkot: { density: 339, ruralPct: 42, state: 'Gujarat' },
  mehsana: { density: 462, ruralPct: 75, state: 'Gujarat' },
  kheda: { density: 541, ruralPct: 77, state: 'Gujarat' },
  sabarkantha: { density: 328, ruralPct: 85, state: 'Gujarat' },
  banaskantha: { density: 290, ruralPct: 87, state: 'Gujarat' },
  gandhinagar: { density: 660, ruralPct: 57, state: 'Gujarat' },
  bhavnagar: { density: 288, ruralPct: 59, state: 'Gujarat' },
  junagadh: { density: 311, ruralPct: 67, state: 'Gujarat' },
  jamnagar: { density: 153, ruralPct: 55, state: 'Gujarat' },
  bharuch: { density: 238, ruralPct: 66, state: 'Gujarat' },
  navsari: { density: 602, ruralPct: 69, state: 'Gujarat' },
  valsad: { density: 561, ruralPct: 63, state: 'Gujarat' },
  panchmahal: { density: 458, ruralPct: 86, state: 'Gujarat' },
  dahod: { density: 583, ruralPct: 91, state: 'Gujarat' },
  patan: { density: 234, ruralPct: 79, state: 'Gujarat' },
  amreli: { density: 205, ruralPct: 74, state: 'Gujarat' },
  kachchh: { density: 46, ruralPct: 65, state: 'Gujarat' },
  surendranagar: { density: 167, ruralPct: 72, state: 'Gujarat' },
  // Rajasthan (state density ~200)
  jaipur: { density: 595, ruralPct: 48, state: 'Rajasthan' },
  udaipur: { density: 262, ruralPct: 80, state: 'Rajasthan' },
  jodhpur: { density: 161, ruralPct: 66, state: 'Rajasthan' },
  alwar: { density: 438, ruralPct: 82, state: 'Rajasthan' },
  ajmer: { density: 305, ruralPct: 60, state: 'Rajasthan' },
  kota: { density: 374, ruralPct: 40, state: 'Rajasthan' },
  sikar: { density: 346, ruralPct: 76, state: 'Rajasthan' },
  // Uttar Pradesh (state density ~829)
  lucknow: { density: 1816, ruralPct: 34, state: 'Uttar Pradesh' },
  varanasi: { density: 2395, ruralPct: 57, state: 'Uttar Pradesh' },
  agra: { density: 1093, ruralPct: 54, state: 'Uttar Pradesh' },
  gorakhpur: { density: 1337, ruralPct: 81, state: 'Uttar Pradesh' },
  // Madhya Pradesh (state density ~236)
  indore: { density: 841, ruralPct: 26, state: 'Madhya Pradesh' },
  bhopal: { density: 855, ruralPct: 19, state: 'Madhya Pradesh' },
  ujjain: { density: 326, ruralPct: 61, state: 'Madhya Pradesh' },
  // Maharashtra (state density ~365)
  pune: { density: 603, ruralPct: 39, state: 'Maharashtra' },
  nashik: { density: 393, ruralPct: 57, state: 'Maharashtra' },
  nagpur: { density: 470, ruralPct: 32, state: 'Maharashtra' },
  satara: { density: 287, ruralPct: 81, state: 'Maharashtra' },
  kolhapur: { density: 504, ruralPct: 68, state: 'Maharashtra' },
  // Bihar (state density ~1106)
  patna: { density: 1823, ruralPct: 57, state: 'Bihar' },
  gaya: { density: 883, ruralPct: 87, state: 'Bihar' },
  muzaffarpur: { density: 1514, ruralPct: 90, state: 'Bihar' },
};

export const STATE_BASELINES: Record<
  string,
  { density: number; ruralPct: number; ppTier: 'LOW' | 'MEDIUM' | 'HIGH'; mult: number; sca: string }
> = {
  gujarat: { density: 308, ruralPct: 57, ppTier: 'HIGH', mult: 1.12, sca: 'Gujarat Scheduled Castes/Minorities/BC Development Corporations & DIC (District Industries Centre)' },
  maharashtra: { density: 365, ruralPct: 55, ppTier: 'HIGH', mult: 1.12, sca: 'State Channelizing Agencies (e.g., MPBCDC / MAVIM / District Industries Centre)' },
  karnataka: { density: 319, ruralPct: 61, ppTier: 'HIGH', mult: 1.12, sca: 'Karnataka State Channelizing Agencies & DIC' },
  'tamil nadu': { density: 555, ruralPct: 52, ppTier: 'HIGH', mult: 1.12, sca: 'TAHDCO / Tamil Nadu State Channelizing Agencies & DIC' },
  telangana: { density: 312, ruralPct: 61, ppTier: 'HIGH', mult: 1.1, sca: 'Telangana State Channelizing Agencies & DIC' },
  haryana: { density: 573, ruralPct: 65, ppTier: 'HIGH', mult: 1.1, sca: 'HSFDC / Haryana State Channelizing Agencies & DIC' },
  punjab: { density: 551, ruralPct: 63, ppTier: 'HIGH', mult: 1.08, sca: 'Punjab State Channelizing Agencies & DIC' },
  kerala: { density: 860, ruralPct: 52, ppTier: 'HIGH', mult: 1.15, sca: 'Kerala State Channelizing Agencies & Kudumbashree / DIC' },
  rajasthan: { density: 200, ruralPct: 75, ppTier: 'MEDIUM', mult: 0.96, sca: 'RSCDC / Rajasthan State Channelizing Agencies & DIC' },
  'madhya pradesh': { density: 236, ruralPct: 72, ppTier: 'MEDIUM', mult: 0.94, sca: 'MP State Channelizing Agencies & District Trade/Industries Centre (DTIC)' },
  'uttar pradesh': { density: 829, ruralPct: 78, ppTier: 'LOW', mult: 0.88, sca: 'UPSCFDC / UP Minorities & BC Corporations & DIC' },
  bihar: { density: 1106, ruralPct: 89, ppTier: 'LOW', mult: 0.85, sca: 'Bihar State Channelizing Agencies & District Industries Centre (DIC)' },
  jharkhand: { density: 414, ruralPct: 76, ppTier: 'LOW', mult: 0.86, sca: 'Jharkhand State Channelizing Agencies & DIC' },
  odisha: { density: 270, ruralPct: 83, ppTier: 'MEDIUM', mult: 0.9, sca: 'OSFDC / Odisha State Channelizing Agencies & DIC' },
  'west bengal': { density: 1028, ruralPct: 68, ppTier: 'MEDIUM', mult: 0.94, sca: 'WBMDFC / WBSCSTOBCDC & District Industries Centre (DIC)' },
  assam: { density: 398, ruralPct: 86, ppTier: 'LOW', mult: 0.88, sca: 'Assam State Channelizing Agencies & DIC' },
  chhattisgarh: { density: 189, ruralPct: 77, ppTier: 'MEDIUM', mult: 0.92, sca: 'CG State Channelizing Agencies & DIC' },
  'andhra pradesh': { density: 304, ruralPct: 70, ppTier: 'MEDIUM', mult: 1.0, sca: 'AP State Channelizing Agencies & DIC' },
  uttarakhand: { density: 189, ruralPct: 70, ppTier: 'MEDIUM', mult: 1.0, sca: 'Uttarakhand State Channelizing Agencies & DIC' },
  'himachal pradesh': { density: 123, ruralPct: 90, ppTier: 'HIGH', mult: 1.05, sca: 'HP State Channelizing Agencies & DIC' },
  goa: { density: 394, ruralPct: 38, ppTier: 'HIGH', mult: 1.18, sca: 'Goa State Channelizing Agencies & DIC' },
  delhi: { density: 11320, ruralPct: 3, ppTier: 'HIGH', mult: 1.25, sca: 'DSFDC / Delhi State Channelizing Agencies' },
};

export function resolveDemographicBaseline(districtName?: string, stateName?: string): DemographicBaseline {
  const dKey = (districtName || '').trim().toLowerCase();
  const sKey = (stateName || '').trim().toLowerCase();

  for (const [key, val] of Object.entries(DISTRICT_DENSITY_2011)) {
    if (dKey.includes(key)) {
      const st = STATE_BASELINES[val.state.toLowerCase()] || {
        density: val.density,
        ruralPct: val.ruralPct,
        ppTier: 'MEDIUM' as const,
        mult: 1.0,
        sca: 'State Channelizing Agency (SCA) / District Industries Centre (DIC)',
      };
      return {
        level: 'DISTRICT',
        label: `${key.charAt(0).toUpperCase() + key.slice(1)}, ${val.state}`,
        densityPerSqKm: val.density,
        ruralSharePct: val.ruralPct,
        purchasingPowerTier: st.ppTier,
        pricingMultiplier: st.mult,
        sourceLabel: 'Census of India 2011 district density baseline + MoSPI state income tier (historical reference)',
        sourceDate: '2011 Census / State SDP tier',
      };
    }
  }

  for (const [key, val] of Object.entries(STATE_BASELINES)) {
    if (sKey.includes(key)) {
      return {
        level: 'STATE',
        label: `${key.charAt(0).toUpperCase() + key.slice(1)} (State average)`,
        densityPerSqKm: val.density,
        ruralSharePct: val.ruralPct,
        purchasingPowerTier: val.ppTier,
        pricingMultiplier: val.mult,
        sourceLabel: 'Census of India 2011 state density baseline + MoSPI state income tier (district-level data unavailable)',
        sourceDate: '2011 Census / State SDP tier',
      };
    }
  }

  return {
    level: 'STATE',
    label: 'India Rural Average (Fallback baseline)',
    densityPerSqKm: 382,
    ruralSharePct: 68,
    purchasingPowerTier: 'MEDIUM',
    pricingMultiplier: 1.0,
    sourceLabel: 'Census of India 2011 national average density (382/sq km) — confirm local count via Gram Panchayat',
    sourceDate: '2011 Census baseline',
  };
}

export function getScaGuidanceForState(stateName?: string) {
  const sKey = (stateName || '').trim().toLowerCase();
  for (const [key, val] of Object.entries(STATE_BASELINES)) {
    if (sKey.includes(key)) {
      return {
        state: key.charAt(0).toUpperCase() + key.slice(1),
        agencies: val.sca,
        note: {
          en: 'Concessional scheme loans are routed through State Channelizing Agencies (SCAs), authorized Channelizing Agencies (CAs), or District Industries Centres (DIC). Confirm exact eligibility and office address locally.',
          hi: 'रियायती योजना लोन राज्य चैनलाइजिंग एजेंसी (SCA), अधिकृत एजेंसी (CA), या जिला उद्योग केंद्र (DIC) के माध्यम से मिलते हैं। सटीक पात्रता व कार्यालय पता अपने जिले में जांचें।',
          gu: 'રાહત દરની લોન રાજ્ય ચેનલાઈઝિંગ એજન્સી (SCA), અધિકૃત એજન્સી (CA) અથવા જિલ્લા ઉદ્યોગ કેન્દ્ર (DIC) દ્વારા મળે છે. ચોક્કસ પાત્રતા અને સરનામું તમારા જિલ્લામાં ચકાસો.',
        },
      };
    }
  }
  return {
    state: stateName || 'Your State',
    agencies: 'State Channelizing Agency (SCA) / Authorized Channelizing Agency (CA) / District Industries Centre (DIC) / Lead Bank',
    note: {
      en: 'Concessional scheme loans are routed through State Channelizing Agencies (SCAs), authorized Channelizing Agencies (CAs), or District Industries Centres (DIC). Confirm exact eligibility locally.',
      hi: 'रियायती योजना लोन राज्य चैनलाइजिंग एजेंसी (SCA) या जिला उद्योग केंद्र (DIC) के माध्यम से मिलते हैं। सटीक पात्रता अपने जिले में जांचें।',
      gu: 'રાહત દરની લોન રાજ્ય ચેનલાઈઝિંગ એજન્સી (SCA) અથવા જિલ્લા ઉદ્યોગ કેન્દ્ર (DIC) દ્વારા મળે છે.',
    },
  };
}
