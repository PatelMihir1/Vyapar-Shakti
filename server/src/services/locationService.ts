import { env } from '../config/env.js';
import { INDIA_STATES } from '../data/indiaLocations.js';

export interface ResolvedPlace {
  displayName: string;
  villageOrTown: string;
  taluka?: string;
  district: string;
  state: string;
  pincode?: string;
  lat: number;
  lng: number;
  source: 'INDIA_POST_API' | 'OSM_NOMINATIM' | 'INTERNAL_DISTRICT_INDEX' | 'GPS_REVERSE_GEOCODE';
  isApproximate: boolean;
}

const cache = new Map<string, { data: unknown; expiresAt: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit || Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCached(key: string, data: unknown) {
  if (cache.size > 300) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Haversine straight-line geographical distance in kilometres.
 * NOTE: Straight-line distance is NOT actual road travel distance.
 */
export function calculateHaversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth mean radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function getStatesList() {
  return INDIA_STATES.map((s) => ({
    code: s.code,
    name: s.name,
    type: s.type,
    districtCount: s.districts.length,
  }));
}

export function getDistrictsForState(stateCodeOrName: string) {
  const clean = stateCodeOrName.trim().toLowerCase();
  const state = INDIA_STATES.find(
    (s) => s.code.toLowerCase() === clean || s.name.en.toLowerCase() === clean
  );
  if (!state) return [];
  return state.districts.map((d) => ({
    name: d.name,
    lat: d.lat ?? null,
    lng: d.lng ?? null,
    talukas: d.talukas || [],
  }));
}

export async function lookupByPincode(pincode: string): Promise<{
  status: 'FOUND' | 'NOT_FOUND' | 'OFFLINE';
  pincode: string;
  places: ResolvedPlace[];
  message: string;
}> {
  const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);
  if (cleanPin.length !== 6) {
    return { status: 'NOT_FOUND', pincode: cleanPin, places: [], message: 'Please enter a valid 6-digit Indian PIN code.' };
  }

  const cacheKey = `pin:${cleanPin}`;
  const cached = getCached<ResolvedPlace[]>(cacheKey);
  if (cached) {
    return { status: 'FOUND', pincode: cleanPin, places: cached, message: 'Loaded from cache.' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const resp = await fetch(`${env.indiaPostApiUrl}/pincode/${cleanPin}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`India Post HTTP ${resp.status}`);

    const json = (await resp.json()) as Array<{
      Status: string;
      Message: string;
      PostOffice?: Array<{
        Name: string;
        Block?: string;
        District: string;
        State: string;
        Pincode: string;
      }> | null;
    }>;

    const offices = json?.[0]?.PostOffice || [];
    if (json?.[0]?.Status !== 'Success' || offices.length === 0) {
      return {
        status: 'NOT_FOUND',
        pincode: cleanPin,
        places: [],
        message: 'PIN code not found in India Post directory. Try searching by village name.',
      };
    }

    // Try enriching coordinates via Nominatim for the PIN code
    let lat = 23.2599;
    let lng = 77.4126;
    let isApproximate = true;
    try {
      const nCtrl = new AbortController();
      const nTimer = setTimeout(() => nCtrl.abort(), 4500);
      const nResp = await fetch(
        `${env.nominatimApiUrl}/search?postalcode=${cleanPin}&countrycodes=in&format=json&limit=1`,
        {
          headers: { 'User-Agent': 'VyaparShakti/2.0 (rural-business-advisory)' },
          signal: nCtrl.signal,
        }
      );
      clearTimeout(nTimer);
      if (nResp.ok) {
        const nJson = (await nResp.json()) as Array<{ lat: string; lon: string }>;
        if (nJson?.[0]) {
          lat = Number(nJson[0].lat);
          lng = Number(nJson[0].lon);
          isApproximate = false;
        }
      }
    } catch {
      // Fallback to district coordinates if Nominatim unavailable
      const distMatch = INDIA_STATES.flatMap((s) => s.districts).find(
        (d) => d.name.toLowerCase() === offices[0].District.toLowerCase()
      );
      if (distMatch?.lat && distMatch?.lng) {
        lat = distMatch.lat;
        lng = distMatch.lng;
      }
    }

    const places: ResolvedPlace[] = offices.slice(0, 20).map((o) => ({
      displayName: `${o.Name}, ${o.Block || o.District}, ${o.State} - ${o.Pincode}`,
      villageOrTown: o.Name,
      taluka: o.Block || '',
      district: o.District,
      state: o.State,
      pincode: o.Pincode,
      lat,
      lng,
      source: 'INDIA_POST_API',
      isApproximate,
    }));

    setCached(cacheKey, places);
    return {
      status: 'FOUND',
      pincode: cleanPin,
      places,
      message: `Found ${places.length} post offices/villages from India Post API.`,
    };
  } catch {
    return {
      status: 'OFFLINE',
      pincode: cleanPin,
      places: [],
      message: 'India Post PIN API is unreachable right now. Select State/District manually or type your village.',
    };
  }
}

export async function searchLocationsIndia(query: string): Promise<{
  status: 'FOUND' | 'OFFLINE' | 'EMPTY';
  results: ResolvedPlace[];
}> {
  const q = query.trim();
  if (q.length < 2) return { status: 'EMPTY', results: [] };

  const cacheKey = `search:${q.toLowerCase()}`;
  const cached = getCached<ResolvedPlace[]>(cacheKey);
  if (cached) return { status: 'FOUND', results: cached };

  // First include instant offline matches from INDIA_STATES districts/talukas
  const localMatches: ResolvedPlace[] = [];
  const lower = q.toLowerCase();
  for (const s of INDIA_STATES) {
    for (const d of s.districts) {
      if (d.name.toLowerCase().includes(lower) && d.lat && d.lng) {
        localMatches.push({
          displayName: `${d.name}, ${s.name.en}`,
          villageOrTown: d.name,
          district: d.name,
          state: s.name.en,
          lat: d.lat,
          lng: d.lng,
          source: 'INTERNAL_DISTRICT_INDEX',
          isApproximate: true,
        });
      }
      for (const t of d.talukas || []) {
        if (t.toLowerCase().includes(lower) && d.lat && d.lng) {
          localMatches.push({
            displayName: `${t}, ${d.name}, ${s.name.en}`,
            villageOrTown: t,
            taluka: t,
            district: d.name,
            state: s.name.en,
            lat: d.lat,
            lng: d.lng,
            source: 'INTERNAL_DISTRICT_INDEX',
            isApproximate: true,
          });
        }
      }
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(
      `${env.nominatimApiUrl}/search?q=${encodeURIComponent(q)}&countrycodes=in&format=json&addressdetails=1&limit=8`,
      {
        headers: { 'User-Agent': 'VyaparShakti/2.0 (rural-business-advisory)' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Nominatim HTTP ${resp.status}`);

    const json = (await resp.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }>;

    const remote: ResolvedPlace[] = json.map((item) => {
      const a = item.address || {};
      const village = a.village || a.town || a.city || a.suburb || a.hamlet || q;
      const taluka = a.county || a.state_district || a.subdistrict || '';
      const district = a.state_district || a.district || a.city || village;
      const state = a.state || 'India';
      return {
        displayName: item.display_name,
        villageOrTown: village,
        taluka,
        district,
        state,
        pincode: a.postcode || undefined,
        lat: Number(item.lat),
        lng: Number(item.lon),
        source: 'OSM_NOMINATIM',
        isApproximate: false,
      };
    });

    const combined = [...remote, ...localMatches].slice(0, 12);
    setCached(cacheKey, combined);
    return { status: combined.length > 0 ? 'FOUND' : 'EMPTY', results: combined };
  } catch {
    if (localMatches.length > 0) return { status: 'FOUND', results: localMatches.slice(0, 10) };
    return { status: 'OFFLINE', results: [] };
  }
}

export async function reverseGeocodeCoords(lat: number, lng: number): Promise<ResolvedPlace> {
  const key = `rev:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = getCached<ResolvedPlace>(key);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(
      `${env.nominatimApiUrl}/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
      {
        headers: { 'User-Agent': 'VyaparShakti/2.0 (rural-business-advisory)' },
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Nominatim reverse HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const a = json.address || {};
    const village = a.village || a.town || a.city || a.suburb || a.hamlet || a.neighbourhood || 'Detected Location';
    const taluka = a.county || a.subdistrict || '';
    const district = a.state_district || a.district || a.city || village;
    const state = a.state || 'India';
    const place: ResolvedPlace = {
      displayName: json.display_name || `${village}, ${district}, ${state}`,
      villageOrTown: village,
      taluka,
      district,
      state,
      pincode: a.postcode || undefined,
      lat,
      lng,
      source: 'GPS_REVERSE_GEOCODE',
      isApproximate: false,
    };
    setCached(key, place);
    return place;
  } catch {
    return {
      displayName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      villageOrTown: 'GPS Coordinates',
      district: 'Confirm manually',
      state: 'India',
      lat,
      lng,
      source: 'GPS_REVERSE_GEOCODE',
      isApproximate: true,
    };
  }
}
