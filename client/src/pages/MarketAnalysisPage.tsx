import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapPin,
  Search,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Store,
  CloudRain,
  Tag,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  List,
  Map as MapIcon,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR, lt, UI_TEXT } from '../i18n/translations';
import { SpeakButton } from '../components/VoiceControls';
import { LocationSelector } from '../components/LocationSelector';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { JourneyStepper } from '../components/JourneyStepper';
import { ExplainButton } from '../components/ExplainButton';

export const MarketAnalysisPage: React.FC = () => {
  const { language, draft, updateDraft, categories, setLastHelpText } = useApp();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLocPicker, setShowLocPicker] = useState(false);
  const [viewMode, setViewMode] = useState<'MAP' | 'LIST'>('MAP');

  // Manual competitor entry + rich Share 3 verification fields
  const [compName, setCompName] = useState('');
  const [compDist, setCompDist] = useState('1.5');
  const [compNote, setCompNote] = useState('');
  const [compProducts, setCompProducts] = useState('');
  const [compPrice, setCompPrice] = useState('');
  const [compDelivery, setCompDelivery] = useState(false);
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ name: string; distanceKm: string; products: string; sellingPrice: string; delivery: boolean }>({
    name: '',
    distanceKm: '1',
    products: '',
    sellingPrice: '',
    delivery: false,
  });
  const [participationOverride, setParticipationOverride] = useState('');
  const [consumptionOverride, setConsumptionOverride] = useState('');
  const [pricingData, setPricingData] = useState<any | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const [aiStrategy, setAiStrategy] = useState<{ text: string; model: string } | null>(null);
  const [aiStrategyLoading, setAiStrategyLoading] = useState(false);
  const [aiStrategyError, setAiStrategyError] = useState<string | null>(null);

  const boundedRadius = Math.min(10, Math.max(5, Number(draft.radiusKm) || 7));

  const runAnalysis = async (opts?: { lat?: number; lng?: number; name?: string; radius?: number; state?: string; district?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const partVal = Number(participationOverride);
      const consVal = Number(consumptionOverride);
      const res = await api.analyzeMarket({
        locationName: opts?.name || draft.locationName || 'Anand, Gujarat',
        radiusKm: opts?.radius || boundedRadius,
        businessSlug: draft.businessType || 'dairy',
        latitude: opts?.lat ?? draft.selectedLocation?.lat,
        longitude: opts?.lng ?? draft.selectedLocation?.lng,
        state: opts?.state ?? draft.selectedLocation?.state,
        district: opts?.district ?? draft.selectedLocation?.district,
        availableMargin: draft.availableMargin,
        manualCompetitorCount: (draft.manualCompetitors || []).filter((m) => m.verificationStatus !== 'CLOSED').length,
        manualHouseholds: draft.observedHouseholds || undefined,
        participationOverridePct: partVal > 0 ? Math.min(100, Math.max(0.1, partVal)) : undefined,
        monthlyConsumptionOverride: consVal > 0 ? Math.min(500, Math.max(0.1, consVal)) : undefined,
        hasSpace: draft.hasSpace ?? true,
      });
      setData(res);
      api
        .analyzePricing({
          businessSlug: draft.businessType || 'dairy',
          purchaseCost: draft.productCost,
          transportCost: Math.round(draft.transport / Math.max(1, draft.dailyCustomers * 26)),
          desiredMarginPct: 25,
          state: opts?.state ?? draft.selectedLocation?.state,
          district: opts?.district ?? draft.selectedLocation?.district,
          addressableHouseholds: draft.observedHouseholds || res.demographics?.estimatedHouseholdsInRadius,
          potentialCustomers: res.customerSegmentation?.totalPotentialCustomers,
          monthlyConsumptionUnits: consVal > 0 ? Math.min(500, Math.max(0.1, consVal)) : undefined,
          userObservedPrices: (draft.manualCompetitors || [])
            .filter((m) => Number(m.sellingPrice) > 0 && m.verificationStatus !== 'CLOSED')
            .map((m) => ({ name: m.name, unit: 'unit', price: Number(m.sellingPrice) })),
        })
        .then(setPricingData)
        .catch(() => {});
    } catch (e: any) {
      setError(e.message || 'Could not load market analysis.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAiStrategy = async () => {
    setAiStrategyLoading(true);
    setAiStrategyError(null);
    try {
      const res = await api.generateMarketStrategy({
        locationName: draft.locationName || 'Anand, Gujarat',
        radiusKm: boundedRadius,
        businessSlug: draft.businessType || 'dairy',
        availableMargin: draft.availableMargin,
        language,
        state: draft.selectedLocation?.state,
        district: draft.selectedLocation?.district,
        manualCompetitorCount: (draft.manualCompetitors || []).length,
      });
      setAiStrategy({ text: res.strategy, model: res.model });
      setData(res.market);
    } catch (e: any) {
      setAiStrategyError(e.message || 'AI strategy unavailable — configure AI_API_KEY in server/.env.');
    } finally {
      setAiStrategyLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis();
    setLastHelpText(
      language === 'gu'
        ? 'તમારું ગામ અથવા GPS લોકેશન પસંદ કરો અને 5–10 કિમી વિસ્તારમાં ઉપલબ્ધ દુકાનો જુઓ.'
        : language === 'en'
        ? 'Use GPS or pick your village/PIN code to analyze available nearby shops within 5–10 km (straight-line distance).'
        : 'GPS या गाँव/पिन कोड चुनकर 5–10 किमी दायरे में उपलब्ध दुकानों और बाजार की स्थिति देखें।'
    );
  }, []);

  useEffect(() => {
    if (!data || !mapContainerRef.current || viewMode !== 'MAP') return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }
    const { lat, lng } = data.coordinates;
    const map = L.map(mapContainerRef.current, {
      scrollWheelZoom: false,
      attributionControl: true,
    }).setView([lat, lng], data.radiusKm >= 7 ? 11 : 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    // Search radius circle (straight-line)
    L.circle([lat, lng], {
      radius: data.radiusKm * 1000,
      color: '#176B45',
      fillColor: '#176B45',
      fillOpacity: 0.12,
      weight: 2,
    }).addTo(map);

    // User's selected location marker (Saffron)
    L.circleMarker([lat, lng], {
      radius: 10,
      fillColor: '#F4A340',
      color: '#26332B',
      weight: 2.5,
      fillOpacity: 1,
    })
      .addTo(map)
      .bindPopup(`<b>${data.locationName}</b><br/>${data.radiusKm} km radius`);

    // Category-relevant competitors (Forest green)
    (data.competitorsData?.competitors || []).forEach((c: any) => {
      L.circleMarker([c.lat, c.lng], {
        radius: 7,
        fillColor: '#176B45',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.95,
      })
        .addTo(map)
        .bindPopup(
          `<b>${c.name}</b><br/>${c.category} • ${c.distanceKm} km${c.address ? `<br/>${c.address}` : ''}<br/><small>OpenStreetMap</small>`
        );
    });

    // Nearby settlements (Blue)
    (data.competitorsData?.settlements || []).forEach((s: any) => {
      L.circleMarker([s.lat, s.lng], {
        radius: 5,
        fillColor: '#0284C7',
        color: '#ffffff',
        weight: 1.5,
        fillOpacity: 0.85,
      })
        .addTo(map)
        .bindPopup(`<b>${s.name}</b><br/>${s.category} • ${s.distanceKm} km`);
    });

    // Distribution hubs (Purple)
    (data.competitorsData?.distributionPoints || []).forEach((d: any) => {
      L.circleMarker([d.lat, d.lng], {
        radius: 6,
        fillColor: '#7C3AED',
        color: '#ffffff',
        weight: 1.5,
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindPopup(`<b>${d.name}</b><br/>${d.category} • ${d.distanceKm} km`);
    });

    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [data, viewMode]);

  const manualList = draft.manualCompetitors || [];

  const handleAddManualCompetitor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim()) return;
    const item = {
      id: `manual-${Date.now()}`,
      name: compName.trim(),
      distanceKm: Math.max(0, Number(compDist) || 0),
      products: compProducts.trim() || undefined,
      sellingPrice: compPrice.trim() || undefined,
      delivery: compDelivery,
      note: compNote.trim() || undefined,
      verificationStatus: 'USER_VERIFIED' as const,
    };
    const next = [...manualList, item];
    updateDraft({ manualCompetitors: next, observedCompetitorsCount: next.filter((x) => x.verificationStatus !== 'CLOSED').length });
    setCompName('');
    setCompProducts('');
    setCompPrice('');
    setCompDelivery(false);
    setCompNote('');
  };

  const cycleCompetitorStatus = (id: string) => {
    const order: Array<'USER_VERIFIED' | 'UNVERIFIED' | 'CLOSED'> = ['USER_VERIFIED', 'UNVERIFIED', 'CLOSED'];
    const next = manualList.map((mc) => {
      if (mc.id !== id) return mc;
      const idx = order.indexOf((mc.verificationStatus as any) || 'USER_VERIFIED');
      return { ...mc, verificationStatus: order[(idx + 1) % order.length] };
    });
    updateDraft({ manualCompetitors: next, observedCompetitorsCount: next.filter((x) => x.verificationStatus !== 'CLOSED').length });
  };

  const removeManualCompetitor = (id: string) => {
    const next = manualList.filter((x) => x.id !== id);
    updateDraft({ manualCompetitors: next, observedCompetitorsCount: next.filter((x) => x.verificationStatus !== 'CLOSED').length });
    if (editingCompId === id) setEditingCompId(null);
  };

  const startEditCompetitor = (mc: any) => {
    setEditingCompId(mc.id);
    setEditDraft({
      name: mc.name || '',
      distanceKm: String(mc.distanceKm ?? 0),
      products: mc.products || '',
      sellingPrice: mc.sellingPrice ? String(mc.sellingPrice) : '',
      delivery: Boolean(mc.delivery),
    });
  };

  const saveEditCompetitor = (id: string) => {
    if (!editDraft.name.trim()) return;
    const next = manualList.map((mc) =>
      mc.id === id
        ? {
            ...mc,
            name: editDraft.name.trim(),
            distanceKm: Math.max(0, Number(editDraft.distanceKm) || 0),
            products: editDraft.products.trim() || undefined,
            sellingPrice: editDraft.sellingPrice.trim() || undefined,
            delivery: editDraft.delivery,
          }
        : mc
    );
    updateDraft({ manualCompetitors: next });
    setEditingCompId(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-10 space-y-5">
      <JourneyStepper currentStep={4} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest">
            {lt(UI_TEXT.nav.market, language)}
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-muted">
            {language === 'gu'
              ? 'GPS કે ગામ/પિન કોડથી 5–10 કિમી બજાર વિશ્લેષણ અને હરીફ નકશો'
              : language === 'en'
              ? '5–10 km hyper-local market analysis using GPS, PIN code or village selection'
              : 'GPS या गाँव/पिन कोड के आधार पर 5–10 किमी स्थानीय बाजार विश्लेषण और नक्शा'}
          </p>
        </div>
        <SpeakButton
          text={
            data
              ? `${data.locationName}. ${lt(data.competitorsData?.message, language)} ${lt(data.competitorsData?.coverageNotice, language)}`
              : ''
          }
        />
      </div>

      {/* Location Selector toggle (mobile-friendly) */}
      <div className="space-y-3">
        <div className="card-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-charcoal min-w-0">
              <MapPin className="h-5 w-5 text-forest shrink-0" />
              <span className="truncate">{draft.locationName || 'India'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const demoComps = [
                    {
                      id: 'demo-1',
                      name: 'Baroda Dairy Parlour (DEMO)',
                      distanceKm: 1.1,
                      products: language === 'gu' ? 'દૂધ, દહીં, છાશ' : language === 'hi' ? 'दूध, दही, छाछ' : 'Milk, Curd, Buttermilk',
                      sellingPrice: '62',
                      delivery: false,
                      note: 'DEMO SAMPLE',
                      verificationStatus: 'USER_VERIFIED' as const,
                    },
                    {
                      id: 'demo-2',
                      name: 'Sayaji Milk Center (DEMO)',
                      distanceKm: 2.6,
                      products: language === 'gu' ? 'તાજું દૂધ, ઘી, પનીર' : language === 'hi' ? 'ताज़ा दूध, घी, पनीर' : 'Fresh Milk, Ghee, Paneer',
                      sellingPrice: '80',
                      delivery: true,
                      note: 'DEMO SAMPLE',
                      verificationStatus: 'USER_VERIFIED' as const,
                    },
                  ];
                  updateDraft({
                    locationName: 'Vadodara (Baroda), Gujarat',
                    radiusKm: 7,
                    businessType: 'dairy',
                    availableMargin: 50000,
                    observedHouseholds: 1800,
                    dailyCustomers: 70,
                    sellingPrice: 68,
                    productCost: 50,
                    hasSpace: true,
                    selectedLocation: {
                      displayName: 'Vadodara (Baroda), Gujarat',
                      villageOrTown: 'Vadodara',
                      state: 'Gujarat',
                      district: 'Vadodara',
                      taluka: 'Vadodara',
                      lat: 22.3072,
                      lng: 73.1812,
                      source: 'DEMO_PRESET',
                      isApproximate: false,
                    },
                    manualCompetitors: demoComps,
                    observedCompetitorsCount: demoComps.length,
                  });
                  runAnalysis({
                    lat: 22.3072,
                    lng: 73.1812,
                    name: 'Vadodara (Baroda), Gujarat',
                    radius: 7,
                    state: 'Gujarat',
                    district: 'Vadodara',
                  });
                }}
                className="rounded-xl bg-saffron-light border border-saffron px-3 py-1.5 text-xs font-extrabold text-amber-950 hover:bg-saffron/30"
              >
                {language === 'gu'
                  ? 'ડેમો લોડ કરો (બરોડા ડેરી)'
                  : language === 'en'
                  ? 'Load Demo (Baroda Dairy)'
                  : 'डेमो लोड करें (बड़ौदा डेयरी)'}
              </button>
              <button
                type="button"
                onClick={() => setShowLocPicker(!showLocPicker)}
                className="btn-secondary !py-2 !px-3.5 !text-xs"
              >
                {showLocPicker
                  ? language === 'gu' ? 'બંધ કરો' : language === 'en' ? 'Hide Picker' : 'बंद करें'
                  : language === 'gu' ? 'GPS / ગામ બદલો' : language === 'en' ? 'Change / GPS' : 'GPS / स्थान बदलें'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
                {language === 'gu' ? 'વ્યવસાય શ્રેણી' : language === 'en' ? 'Business Category' : 'व्यवसाय श्रेणी'}
              </label>
              <select
                value={draft.businessType}
                onChange={(e) => updateDraft({ businessType: e.target.value })}
                className="input-friendly !min-h-[46px]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {lt(c.name, language)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
                {language === 'gu' ? 'શોધ વિસ્તાર (5 / 7 / 10 કિમી)' : language === 'en' ? 'Market Radius (5 / 7 / 10 km)' : 'खोज दायरा (5 / 7 / 10 किमी)'}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[5, 7, 10].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      updateDraft({ radiusKm: km });
                      runAnalysis({ radius: km });
                    }}
                    className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-extrabold border-2 transition-colors ${
                      boundedRadius === km
                        ? 'bg-forest text-cream border-forest'
                        : 'bg-offwhite text-charcoal border-forest/15 hover:bg-forest-tint'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={() => runAnalysis()}
                disabled={loading}
                className="btn-primary w-full !min-h-[46px]"
              >
                <Search className="h-4 w-4" />
                {loading ? '...' : language === 'en' ? 'Analyze' : language === 'gu' ? 'તપાસો' : 'जाँचें'}
              </button>
            </div>
          </div>
        </div>

        {showLocPicker && (
          <LocationSelector
            onConfirm={(loc) => {
              setShowLocPicker(false);
              runAnalysis({ lat: loc.lat, lng: loc.lng, name: loc.displayName });
            }}
          />
        )}
      </div>

      {error && <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</div>}

      {data && (
        <div className="space-y-5">
          {/* Interactive Map + Competitors */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 card-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-charcoal flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-forest" />
                  {data.locationName} ({data.radiusKm} km)
                </h2>
                <div className="flex items-center gap-1.5">
                  <div className="inline-flex rounded-xl border border-forest/20 bg-offwhite p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('MAP')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                        viewMode === 'MAP' ? 'bg-forest text-cream' : 'text-charcoal hover:bg-forest-tint'
                      }`}
                    >
                      <MapIcon className="h-3.5 w-3.5" />
                      {language === 'gu' ? 'નકશો' : language === 'en' ? 'Map' : 'नक्शा'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('LIST')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                        viewMode === 'LIST' ? 'bg-forest text-cream' : 'text-charcoal hover:bg-forest-tint'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      {language === 'gu' ? 'યાદી' : language === 'en' ? 'List' : 'सूची'}
                    </button>
                  </div>
                </div>
              </div>

              {viewMode === 'MAP' ? (
                <div ref={mapContainerRef} className="h-64 sm:h-80 w-full rounded-2xl border border-forest/15 bg-forest-tint/40" />
              ) : (
                <div className="h-64 sm:h-80 w-full overflow-y-auto rounded-2xl border border-forest/15 bg-offwhite p-3 space-y-3 text-xs">
                  <div>
                    <div className="font-extrabold text-forest mb-1">
                      {language === 'gu' ? 'નજીકના ગામો અને વસાહતો' : language === 'en' ? 'Nearby Villages & Settlements' : 'आसपास के गाँव व बस्तियाँ'} ({(data.competitorsData?.settlements || []).length})
                    </div>
                    {(data.competitorsData?.settlements || []).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {data.competitorsData.settlements.map((s: any) => (
                          <div key={s.id} className="flex justify-between bg-white rounded-lg px-2.5 py-1.5 border border-forest/10">
                            <span className="font-bold truncate">{s.name}</span>
                            <span className="text-sky-700 font-bold shrink-0">{s.distanceKm} km</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-charcoal-muted">
                        {language === 'gu' ? 'ઓનલાઈન નકશામાં કોઈ ગામ મળ્યું નથી.' : language === 'en' ? 'No mapped settlements returned — verify locally.' : 'मैप पर बस्तियाँ नहीं मिलीं — स्थानीय जाँच करें।'}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-extrabold text-violet-800 mb-1">
                      {language === 'gu' ? 'બજાર અને વિતરણ સ્થળો' : language === 'en' ? 'Nearby Markets & Distribution Hubs' : 'पास के बाजार व वितरण केंद्र'} ({(data.competitorsData?.distributionPoints || []).length})
                    </div>
                    {(data.competitorsData?.distributionPoints || []).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {data.competitorsData.distributionPoints.map((d: any) => (
                          <div key={d.id} className="flex justify-between bg-white rounded-lg px-2.5 py-1.5 border border-violet-200">
                            <span className="font-bold truncate">{d.name}</span>
                            <span className="text-violet-700 font-bold shrink-0">{d.distanceKm} km</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-charcoal-muted">
                        {language === 'gu' ? 'હાટ બજાર / બસ સ્ટેન્ડ સ્થાનિક રીતે તપાસો.' : language === 'en' ? 'Check local weekly haats, mandi & bus stands.' : 'साप्ताहिक हाट, मंडी और बस स्टैंड स्थानीय रूप से देखें।'}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="font-extrabold text-charcoal mb-1">
                      {language === 'gu' ? 'દુકાનો (OSM + તમે ઉમેરેલ)' : language === 'en' ? 'Relevant Competitors (OSM + User Added)' : 'संबंधित दुकानें (OSM + स्वयं जोड़ी)'}
                    </div>
                    <div className="space-y-1">
                      {[...(data.competitorsData?.competitors || []), ...manualList].map((c: any) => (
                        <div key={c.id} className="flex justify-between bg-white rounded-lg px-2.5 py-1.5 border border-forest/10">
                          <span className="font-bold truncate">{c.name}</span>
                          <span className="text-forest font-bold shrink-0">{c.distanceKm} km</span>
                        </div>
                      ))}
                      {(data.competitorsData?.competitors || []).length === 0 && manualList.length === 0 && (
                        <div className="text-charcoal-muted">
                          {language === 'gu' ? 'હજી કોઈ હરીફ નોંધાયેલ નથી.' : language === 'en' ? 'No competitors listed yet.' : 'अभी कोई प्रतिस्पर्धी दर्ज नहीं।'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Competitor Density Visualization Meter */}
              {data.demographics && (
                <div className="rounded-xl bg-offwhite p-3 border border-forest/10 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-charcoal">
                      {language === 'gu'
                        ? 'હરીફ ઘનતા (Competitor Density)'
                        : language === 'en'
                        ? 'Competitor Density Meter'
                        : 'प्रतिस्पर्धी घनत्व मीटर'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        data.demographics.competitorDensityLevel === 'HIGH'
                          ? 'bg-rose-100 text-rose-800'
                          : data.demographics.competitorDensityLevel === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {data.demographics.competitorDensityPer10k} / 10k • {data.demographics.competitorDensityLevel}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        data.demographics.competitorDensityLevel === 'HIGH'
                          ? 'bg-rose-600'
                          : data.demographics.competitorDensityLevel === 'MEDIUM'
                          ? 'bg-saffron'
                          : 'bg-forest'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(8, Math.round((data.demographics.competitorDensityPer10k / 6) * 100)))}%` }}
                    />
                  </div>
                  {data.lastCheckedAt && (
                    <div className="flex items-center gap-1 text-[10px] text-charcoal-muted">
                      <Clock className="h-3 w-3" />
                      {language === 'gu' ? 'છેલ્લે તપાસ્યું:' : language === 'en' ? 'Last checked:' : 'अंतिम जाँच:'}{' '}
                      {new Date(data.lastCheckedAt).toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
              )}

              {/* Map Marker Legend */}
              <div className="flex flex-wrap gap-3 text-[11px] font-bold text-charcoal-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-saffron border border-charcoal" />
                  {language === 'gu' ? 'તમારું સ્થળ' : language === 'en' ? 'Selected Point' : 'आपका स्थान'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-forest" />
                  {language === 'gu' ? 'હરીફ દુકાનો' : language === 'en' ? 'Competitors' : 'प्रतिस्पर्धी'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-sky-600" />
                  {language === 'gu' ? 'નજીકના ગામ' : language === 'en' ? 'Settlements' : 'आसपास के गाँव'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-violet-600" />
                  {language === 'gu' ? 'બજાર/બસ સ્ટેન્ડ' : language === 'en' ? 'Market / Hub' : 'बाजार/बस स्टैंड'}
                </span>
              </div>

              <div className="rounded-xl bg-amber-50 border border-saffron/40 p-2.5 text-[11px] sm:text-xs text-amber-950 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{lt(data.competitorsData?.coverageNotice, language)}</span>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              {/* Discovered Competitors with straight-line distance */}
              <div className="card-surface p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-charcoal flex items-center gap-2">
                    <Store className="h-5 w-5 text-forest" />
                    {language === 'gu' ? 'નજીકના હરીફો' : language === 'en' ? 'Relevant Competitors' : 'संबंधित प्रतिस्पर्धी'}
                  </h3>
                  <span className={data.competitorsData?.status === 'LIVE_OSM_DATA' ? 'badge-verified' : 'badge-estimate'}>
                    {data.competitorsData?.status === 'LIVE_OSM_DATA'
                      ? lt(UI_TEXT.common.sourceVerified, language)
                      : lt(UI_TEXT.common.sourceUnavailable, language)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-charcoal leading-relaxed">
                  {lt(data.competitorsData?.message, language)}
                </p>

                {(data.competitorsData?.competitors || []).length > 0 && (
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {data.competitorsData.competitors.map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-offwhite px-3 py-2 text-xs border border-forest/10">
                        <div className="min-w-0">
                          <div className="font-bold text-charcoal truncate">{c.name}</div>
                          <div className="text-[10px] text-charcoal-muted">{c.category}{c.address ? ` • ${c.address}` : ''}</div>
                        </div>
                        <span className="shrink-0 font-extrabold text-forest">{c.distanceKm} km</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Manual Add Competitor Form */}
                <form onSubmit={handleAddManualCompetitor} className="pt-2 border-t border-forest/10 space-y-2">
                  <div className="text-xs font-extrabold text-forest">
                    {language === 'gu'
                      ? '+ સ્થાનિક હરીફ દુકાન જાતે ઉમેરો'
                      : language === 'en'
                      ? '+ Add Local Competitor Manually'
                      : '+ स्थानीय दुकान स्वयं जोड़ें'}
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={compName}
                      onChange={(e) => setCompName(e.target.value)}
                      placeholder={language === 'gu' ? 'દુકાનનું નામ' : language === 'en' ? 'Shop name' : 'दुकान का नाम'}
                      className="input-friendly !min-h-[40px] !py-1.5 !text-xs col-span-7"
                    />
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={compDist}
                      onChange={(e) => setCompDist(e.target.value)}
                      placeholder="km"
                      className="input-friendly !min-h-[40px] !py-1.5 !text-xs col-span-3"
                    />
                    <button type="submit" className="btn-primary !min-h-[40px] !px-0 col-span-2" aria-label="Add">
                      <Plus className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      value={compProducts}
                      onChange={(e) => setCompProducts(e.target.value)}
                      placeholder={language === 'gu' ? 'વસ્તુઓ (દા.ત. દૂધ, દહીં)' : language === 'en' ? 'Products (e.g. milk, curd)' : 'उत्पाद (जैसे दूध, दही)'}
                      className="input-friendly !min-h-[38px] !py-1 !text-xs col-span-6"
                    />
                    <input
                      type="number"
                      min="0"
                      value={compPrice}
                      onChange={(e) => setCompPrice(e.target.value)}
                      placeholder={language === 'en' ? 'Price ₹' : 'दाम ₹'}
                      className="input-friendly !min-h-[38px] !py-1 !text-xs col-span-3"
                    />
                    <label className="col-span-3 flex items-center justify-center gap-1 text-[10px] font-bold text-charcoal bg-offwhite rounded-xl border border-forest/15 px-1">
                      <input type="checkbox" checked={compDelivery} onChange={(e) => setCompDelivery(e.target.checked)} />
                      {language === 'en' ? 'Deliv.' : language === 'gu' ? 'ડિલિ.' : 'डिलि.'}
                    </label>
                  </div>
                </form>

                {manualList.length > 0 && (
                  <div className="space-y-1.5">
                    {manualList.map((mc) => (
                      <div key={mc.id} className="rounded-xl bg-sky-50 px-3 py-2 text-xs border border-sky-200 space-y-1">
                        {editingCompId === mc.id ? (
                          <div className="grid grid-cols-12 gap-1.5">
                            <input
                              type="text"
                              value={editDraft.name}
                              onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                              className="input-friendly !min-h-[34px] !py-1 !text-xs col-span-8"
                              placeholder={language === 'gu' ? 'દુકાનનું નામ' : language === 'en' ? 'Shop name' : 'दुकान का नाम'}
                            />
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={editDraft.distanceKm}
                              onChange={(e) => setEditDraft({ ...editDraft, distanceKm: e.target.value })}
                              className="input-friendly !min-h-[34px] !py-1 !text-xs col-span-4"
                              placeholder="km"
                            />
                            <input
                              type="text"
                              value={editDraft.products}
                              onChange={(e) => setEditDraft({ ...editDraft, products: e.target.value })}
                              className="input-friendly !min-h-[34px] !py-1 !text-xs col-span-5"
                              placeholder={language === 'gu' ? 'વસ્તુઓ' : language === 'en' ? 'Products' : 'उत्पाद'}
                            />
                            <input
                              type="number"
                              min="0"
                              value={editDraft.sellingPrice}
                              onChange={(e) => setEditDraft({ ...editDraft, sellingPrice: e.target.value })}
                              className="input-friendly !min-h-[34px] !py-1 !text-xs col-span-3"
                              placeholder="₹"
                            />
                            <label className="col-span-4 flex items-center justify-center gap-1 text-[10px] font-bold text-charcoal bg-white rounded-lg border border-sky-200">
                              <input
                                type="checkbox"
                                checked={editDraft.delivery}
                                onChange={(e) => setEditDraft({ ...editDraft, delivery: e.target.checked })}
                              />
                              {language === 'en' ? 'Deliv.' : language === 'gu' ? 'ડિલિ.' : 'डिलि.'}
                            </label>
                            <div className="col-span-12 flex justify-end gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingCompId(null)}
                                className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-300 px-2.5 py-1 text-[11px] font-bold text-charcoal"
                              >
                                <X className="h-3 w-3" />
                                {language === 'en' ? 'Cancel' : language === 'gu' ? 'રદ' : 'रद्द'}
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditCompetitor(mc.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1 text-[11px] font-bold text-cream"
                              >
                                <Check className="h-3 w-3" />
                                {language === 'en' ? 'Save' : language === 'gu' ? 'સેવ' : 'सेव'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span className={`font-bold truncate ${mc.verificationStatus === 'CLOSED' ? 'line-through text-stone-500' : 'text-sky-950'}`}>
                                {mc.name} ({mc.distanceKm} km)
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => cycleCompetitorStatus(mc.id)}
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                                    mc.verificationStatus === 'CLOSED'
                                      ? 'bg-stone-200 text-stone-700'
                                      : mc.verificationStatus === 'UNVERIFIED'
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-forest-tint text-forest'
                                  }`}
                                >
                                  {mc.verificationStatus === 'CLOSED'
                                    ? language === 'gu'
                                      ? 'બંધ'
                                      : language === 'hi'
                                      ? 'बंद'
                                      : 'CLOSED'
                                    : mc.verificationStatus === 'UNVERIFIED'
                                    ? language === 'gu'
                                      ? 'ચકાસવાનું બાકી'
                                      : language === 'hi'
                                      ? 'असत्यापित'
                                      : 'UNVERIFIED'
                                    : language === 'gu'
                                    ? 'ચકાસાયેલ'
                                    : language === 'hi'
                                    ? 'सत्यापित'
                                    : 'VERIFIED'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEditCompetitor(mc)}
                                  className="text-sky-700 hover:text-sky-900"
                                  aria-label={language === 'en' ? 'Edit competitor' : 'Edit'}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeManualCompetitor(mc.id)}
                                  className="text-rose-600"
                                  aria-label={language === 'en' ? 'Delete competitor' : 'Delete'}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            {(mc.products || mc.sellingPrice) && (
                              <div className="text-[10px] text-sky-900">
                                {mc.products ? `${mc.products} • ` : ''}
                                {mc.sellingPrice ? `₹${mc.sellingPrice} • ` : ''}
                                {mc.delivery
                                  ? language === 'gu'
                                    ? 'ડિલિવરી ✓'
                                    : language === 'hi'
                                    ? 'डिलीवरी ✓'
                                    : 'Delivery ✓'
                                  : language === 'gu'
                                  ? 'ડિલિવરી નથી'
                                  : language === 'hi'
                                  ? 'डिलीवरी नहीं'
                                  : 'No delivery'}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Household Input + Census 2011 Baseline */}
              <div className="card-surface p-4 space-y-2.5 border border-sky-200 bg-sky-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-sky-950">
                    {language === 'gu'
                      ? 'ગ્રાહક આધાર (Census 2011 + જાતે ઉમેરો)'
                      : language === 'en'
                      ? 'Consumer Base (Census Baseline + Manual)'
                      : 'ग्राहक आधार (Census 2011 + स्वयं सुधार)'}
                  </span>
                  <span className="badge-user">
                    {data.demographics?.level === 'DISTRICT'
                      ? language === 'gu'
                        ? 'જિલ્લો 2011'
                        : language === 'hi'
                        ? 'जिला 2011'
                        : 'District 2011'
                      : language === 'gu'
                      ? 'રાજ્ય આધાર'
                      : language === 'hi'
                      ? 'राज्य औसत'
                      : 'State Baseline'}
                  </span>
                </div>
                {data.demographics && (
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl bg-white p-2 border border-sky-200">
                      <div className="text-[10px] font-bold text-sky-800">{language === 'en' ? 'Est. Households' : language === 'gu' ? 'અંદાજિત પરિવારો' : 'अनुमानित परिवार'}</div>
                      <div className="text-base font-extrabold text-sky-950">
                        ~{Number(data.demographics.estimatedHouseholdsInRadius || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white p-2 border border-sky-200">
                      <div className="text-[10px] font-bold text-sky-800">{language === 'en' ? 'Shops / 10k People' : language === 'gu' ? 'દુકાન / 10k લોકો' : 'दुकानें / 10k लोग'}</div>
                      <div className="text-base font-extrabold text-forest">
                        {data.demographics.competitorDensityPer10k} ({data.demographics.competitorDensityLevel})
                      </div>
                    </div>
                  </div>
                )}
                <p className="text-[11px] text-sky-900 leading-relaxed">{lt(data.customerBaseStatus?.note, language)}</p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={draft.observedHouseholds ?? ''}
                    onChange={(e) =>
                      updateDraft({ observedHouseholds: e.target.value ? Number(e.target.value) : null })
                    }
                    placeholder={language === 'gu' ? 'પરિવારોની સંખ્યા (દા.ત. 500)' : language === 'en' ? 'Override households from Panchayat' : 'ग्राम पंचायत से सही परिवार संख्या लिखें'}
                    className="input-friendly !min-h-[44px] !py-1.5 !text-sm flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => runAnalysis()}
                    className="btn-secondary !min-h-[44px] !px-3.5 !text-xs shrink-0"
                  >
                    {language === 'gu' ? 'અપડેટ' : language === 'en' ? 'Apply' : 'लागू करें'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Opportunities & Pricing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-charcoal flex items-center gap-2">
                  <Tag className="h-5 w-5 text-saffron-dark" />
                  {language === 'en' ? 'Pricing Benchmark' : language === 'gu' ? 'અંદાજિત ભાવ સંદર્ભ' : 'अनुमानित दाम संदर्भ'}
                </h3>
                <span className="badge-estimate">{lt(UI_TEXT.common.sourceEstimate, language)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-offwhite p-2.5">
                  <div className="text-[10px] font-bold text-charcoal-muted">{language === 'en' ? 'Economy' : language === 'gu' ? 'સસ્તો' : 'किफायती'}</div>
                  <div className="text-base font-extrabold text-charcoal">{formatINR(data.pricingBenchmark.economyPrice || data.pricingBenchmark.indicativeUnitCost)}</div>
                </div>
                <div className="rounded-xl bg-forest-tint p-2.5 border border-forest/20">
                  <div className="text-[10px] font-bold text-forest">{language === 'en' ? 'Optimal Price' : language === 'gu' ? 'શ્રેષ્ઠ ભાવ' : 'उचित मूल्य'}</div>
                  <div className="text-lg font-extrabold text-forest">{formatINR(data.pricingBenchmark.indicativeSellingPrice)}</div>
                </div>
                <div className="rounded-xl bg-offwhite p-2.5">
                  <div className="text-[10px] font-bold text-charcoal-muted">{language === 'en' ? 'Value-Add' : language === 'gu' ? 'પ્રીમિયમ' : 'प्रीमियम'}</div>
                  <div className="text-base font-extrabold text-amber-800">{formatINR(data.pricingBenchmark.valueAddPrice || data.pricingBenchmark.indicativeSellingPrice)}</div>
                </div>
              </div>
              {data.pricingBenchmark.estimatedMonthlyLocalMarketValue && (
                <div className="text-xs font-bold text-forest bg-forest-tint/60 rounded-xl px-3 py-2">
                  {language === 'gu'
                    ? `અંદાજિત માસિક સ્થાનિક બજાર મૂલ્ય: ${formatINR(data.pricingBenchmark.estimatedMonthlyLocalMarketValue)}`
                    : language === 'en'
                    ? `Est. Monthly Local Market Value: ${formatINR(data.pricingBenchmark.estimatedMonthlyLocalMarketValue)} (${data.pricingBenchmark.purchasingPowerTier} PP tier)`
                    : `अनुमानित मासिक स्थानीय बाजार मूल्य: ${formatINR(data.pricingBenchmark.estimatedMonthlyLocalMarketValue)} (${data.pricingBenchmark.purchasingPowerTier})`}
                </div>
              )}
              <p className="text-xs text-charcoal-muted">{lt(data.pricingBenchmark.note, language)}</p>
            </div>

            <div className="card-surface p-5 space-y-2.5">
              <h3 className="text-base font-extrabold text-charcoal flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-forest" />
                {language === 'gu' ? 'તપાસવા જેવી તકો અને માધ્યમો' : language === 'en' ? 'Opportunities to Investigate' : 'जाँचने योग्य स्थानीय अवसर'}
              </h3>
              <ul className="space-y-1.5">
                {(data.underservedOpportunities || []).map((opp: any, idx: number) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm font-semibold text-charcoal">
                    <CheckCircle2 className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                    {lt(opp, language)}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Detailed Location & Budget-Specific SWOT */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-extrabold text-forest">
                {language === 'gu'
                  ? 'સ્થાન અને બજેટ આધારિત SWOT વિશ્લેષણ'
                  : language === 'en'
                  ? 'Location & Budget-Specific SWOT Analysis'
                  : 'स्थान और बजट आधारित विस्तृत SWOT विश्लेषण'}
              </h2>
              <ProvenanceBadge type="MODEL_ESTIMATE" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                { key: 'strengths', title: { hi: 'ताकत (Strengths)', gu: 'શક્તિ (Strengths)', en: 'Strengths' }, color: 'bg-emerald-50 border-emerald-200 text-emerald-950' },
                { key: 'weaknesses', title: { hi: 'कमजोरी (Weaknesses)', gu: 'નબળાઈ (Weaknesses)', en: 'Weaknesses' }, color: 'bg-amber-50 border-amber-200 text-amber-950' },
                { key: 'opportunities', title: { hi: 'अवसर (Opportunities)', gu: 'તકો (Opportunities)', en: 'Opportunities' }, color: 'bg-sky-50 border-sky-200 text-sky-950' },
                { key: 'threats', title: { hi: 'जोखिम (Threats)', gu: 'જોખમો (Threats)', en: 'Threats' }, color: 'bg-rose-50 border-rose-200 text-rose-950' },
              ].map((box) => {
                const detailedItems = data.detailedSwot?.[box.key];
                return (
                  <div key={box.key} className={`rounded-2xl border-2 p-4 space-y-2.5 ${box.color}`}>
                    <h3 className="text-sm sm:text-base font-extrabold">{lt(box.title, language)}</h3>
                    {detailedItems && detailedItems.length > 0 ? (
                      <div className="space-y-2.5">
                        {detailedItems.map((it: any, idx: number) => (
                          <div key={idx} className="rounded-xl bg-white/80 p-3 border border-black/5 space-y-1 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-extrabold text-charcoal">{lt(it.title, language)}</span>
                              <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold border border-black/10">
                                {it.confidence}
                              </span>
                            </div>
                            <p className="text-charcoal/90 leading-relaxed">{lt(it.explanation, language)}</p>
                            <div className="text-[11px] text-charcoal-muted">
                              <b>{language === 'gu' ? 'આધાર:' : language === 'en' ? 'Basis:' : 'आधार:'}</b> {lt(it.basis, language)}
                            </div>
                            <div className="text-[11px] font-bold text-forest">
                              → {lt(it.action, language)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <ul className="space-y-1 text-xs sm:text-sm">
                        {(data.swot?.[box.key] || []).map((item: any, idx: number) => (
                          <li key={idx}>• {lt(item, language)}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dedicated 9-Point Local Threat Identification & Risk Matrix */}
          {(data.threatAssessment || []).length > 0 && (
            <div className="card-surface p-4 sm:p-6 space-y-3 border-2 border-saffron/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-charcoal flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-amber-700" />
                  {language === 'gu'
                    ? 'સ્થાનિક જોખમ મૂલ્યાંકન અને બચાવના ઉપાય (9 મુદ્દા)'
                    : language === 'en'
                    ? 'Local Threat Identification & Risk Mitigation (9 Factors)'
                    : 'स्थानीय जोखिम मूल्यांकन और बचाव के उपाय (9 बिंदु)'}
                </h2>
                <ProvenanceBadge type="MODEL_ESTIMATE" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {data.threatAssessment.map((t: any) => (
                  <div
                    key={t.id}
                    className={`rounded-2xl p-3.5 border space-y-1.5 text-xs ${
                      t.level === 'HIGH'
                        ? 'bg-rose-50/70 border-rose-200'
                        : t.level === 'MEDIUM'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-extrabold text-charcoal">{lt(t.label, language)}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          t.level === 'HIGH'
                            ? 'bg-rose-200 text-rose-950'
                            : t.level === 'MEDIUM'
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-emerald-200 text-emerald-950'
                        }`}
                      >
                        {t.level === 'HIGH'
                          ? language === 'gu' ? 'ઉચ્ચ' : language === 'en' ? 'HIGH' : 'अधिक'
                          : t.level === 'MEDIUM'
                          ? language === 'gu' ? 'મધ્યમ' : language === 'en' ? 'MEDIUM' : 'मध्यम'
                          : language === 'gu' ? 'ઓછું' : language === 'en' ? 'LOW' : 'कम'}
                      </span>
                    </div>
                    <p className="text-charcoal/90 leading-relaxed">{lt(t.explanation, language)}</p>
                    <div className="pt-1 border-t border-black/10 font-bold text-forest">
                      ✓ {lt(t.mitigation, language)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Dynamic AI Localized Strategy (uses hosted open-source LLM with real data) */}
          <div className="card-surface p-4 sm:p-5 space-y-3 border-2 border-forest/20 bg-forest-tint/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-extrabold text-forest">
                {language === 'gu'
                  ? 'AI સ્થાનિક વ્યવસાય રણનીતિ'
                  : language === 'en'
                  ? 'Dynamic AI Localized Strategy'
                  : 'AI आधारित स्थानीय व्यवसाय रणनीति'}
              </div>
              <button
                type="button"
                onClick={handleGenerateAiStrategy}
                disabled={aiStrategyLoading}
                className="btn-primary !min-h-[40px] !py-2 !px-4 !text-xs sm:!text-sm"
              >
                {aiStrategyLoading ? '...' : language === 'gu' ? 'AI રણનીતિ બનાવો' : language === 'en' ? 'Generate Strategy' : 'रणनीति बनाएं'}
              </button>
            </div>
            {aiStrategyError && (
              <div className="rounded-xl bg-amber-50 border border-saffron p-3 text-xs text-amber-950">{aiStrategyError}</div>
            )}
            {aiStrategy && (
              <div className="rounded-xl bg-white p-4 border border-forest/15 text-xs sm:text-sm whitespace-pre-line leading-relaxed space-y-2">
                <div>{aiStrategy.text}</div>
                <div className="flex items-center justify-between pt-2 border-t border-forest/10">
                  <SpeakButton text={aiStrategy.text} compact />
                  <span className="text-[10px] font-bold text-forest">{aiStrategy.model}</span>
                </div>
              </div>
            )}
          </div>

          {/* SCA / CA Application Guidance */}
          {data.scaGuidance && (
            <div className="card-surface p-4 space-y-1.5 border border-forest/15 bg-offwhite">
              <div className="text-xs sm:text-sm font-extrabold text-forest">
                {language === 'gu'
                  ? 'લોન માટે ક્યાં અરજી કરવી? (SCA / CA / DIC)'
                  : language === 'en'
                  ? 'Where to Apply (State Channelizing Agency / DIC)'
                  : 'लोन के लिए कहाँ संपर्क करें? (SCA / CA / जिला उद्योग केंद्र)'}
              </div>
              <div className="text-xs font-bold text-charcoal">{data.scaGuidance.agencies}</div>
              <div className="text-[11px] text-charcoal-muted">{lt(data.scaGuidance.note, language)}</div>
            </div>
          )}

          {/* SHARE 3: CUSTOMER SEGMENTATION + OPPORTUNITY SCORE (0-100) */}
          {data.customerSegmentation && (
            <div className="card-surface p-4 sm:p-5 space-y-3 border border-forest/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-forest">
                  {language === 'gu'
                    ? 'ગ્રાહક વર્ગીકરણ અને અંદાજિત માસિક માંગ'
                    : language === 'en'
                    ? 'Customer Segmentation & Demand Estimate'
                    : 'ग्राहक विभाजन और अनुमानित मासिक मांग'}
                </h3>
                <ProvenanceBadge type={draft.observedHouseholds ? 'USER_PROVIDED' : 'HISTORICAL_DATA'} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {data.customerSegmentation.segments.map((seg: any) => (
                  <div key={seg.id} className="rounded-xl bg-offwhite p-3 border border-forest/10 space-y-1">
                    <div className="text-xs font-extrabold text-charcoal">{lt(seg.label, language)}</div>
                    <div className="text-lg font-extrabold text-forest">
                      ~{seg.potentialCustomers.toLocaleString('en-IN')}{' '}
                      <span className="text-[11px] font-semibold text-charcoal-muted">
                        ({seg.participationPct}%)
                      </span>
                    </div>
                    <div className="text-[11px] text-charcoal-muted">
                      ~{seg.estMonthlyDemandUnits.toLocaleString('en-IN')} {lt(seg.unitLabel, language)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-xl bg-forest-tint/30 p-3 border border-forest/15">
                <div className="sm:col-span-4">
                  <label className="block text-[10px] font-bold text-charcoal-muted mb-1">
                    {language === 'gu'
                      ? 'ભાગીદારી દર (%)'
                      : language === 'en'
                      ? 'Participation Rate (%)'
                      : 'भागीदारी दर (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    max="100"
                    value={participationOverride}
                    onChange={(e) => setParticipationOverride(e.target.value)}
                    placeholder={`${data.customerSegmentation.segments[0]?.participationPct ?? 10}%`}
                    className="input-friendly !min-h-[40px] !py-1 !text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-[10px] font-bold text-charcoal-muted mb-1">
                    {language === 'gu'
                      ? 'માસિક વપરાશ / ગ્રાહક'
                      : language === 'en'
                      ? 'Monthly Units / Customer'
                      : 'मासिक खपत / ग्राहक'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    max="500"
                    value={consumptionOverride}
                    onChange={(e) => setConsumptionOverride(e.target.value)}
                    placeholder={`${data.customerSegmentation.segments[0]?.monthlyConsumptionUnits ?? 4}`}
                    className="input-friendly !min-h-[40px] !py-1 !text-xs bg-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => runAnalysis()}
                    disabled={loading}
                    className="btn-primary w-full !min-h-[40px] !py-1.5 !text-xs"
                  >
                    {loading ? '...' : language === 'gu' ? 'ફરી ગણો' : language === 'en' ? 'Recalculate' : 'फिर से गिनें'}
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-charcoal-muted">{lt(data.customerSegmentation.note, language)}</div>
            </div>
          )}

          {data.opportunityAnalysis && (
            <div className="card-surface p-4 sm:p-5 space-y-3 border-2 border-forest/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-forest">
                    {language === 'gu'
                      ? 'તક સ્કોર (Opportunity Score)'
                      : language === 'en'
                      ? 'Explainable Opportunity Score'
                      : 'तर्कसंगत अवसर स्कोर (100 में से)'}
                  </h3>
                  <div className="text-[11px] text-charcoal-muted">
                    {language === 'gu' ? 'વિશ્વસનીયતા:' : language === 'hi' ? 'विश्वसनीयता:' : 'Confidence:'}{' '}
                    <b>{data.opportunityAnalysis.confidenceLevel}</b>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ProvenanceBadge type="MODEL_ESTIMATE" />
                  <span className="rounded-2xl bg-forest text-cream px-3.5 py-1.5 text-xl font-extrabold">
                    {data.opportunityAnalysis.scoreOutOf100}/100
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {data.opportunityAnalysis.factors.map((f: any) => (
                  <div key={f.id} className="rounded-xl bg-offwhite p-2.5 border border-forest/10 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{lt(f.label, language)}</span>
                      <span className="text-forest">{f.score}/{f.maxScore}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-forest-tint overflow-hidden">
                      <div className="h-full bg-forest rounded-full" style={{ width: `${Math.round((f.score / f.maxScore) * 100)}%` }} />
                    </div>
                    <div className="text-[10px] text-charcoal-muted">{lt(f.reason, language)}</div>
                  </div>
                ))}
              </div>
              {(data.top3Opportunities || []).length > 0 && (
                <div className="pt-2 border-t border-forest/10">
                  <div className="text-xs font-extrabold text-charcoal mb-2">
                    {language === 'gu' ? 'ટોચની 3 તકો:' : language === 'en' ? 'Top 3 Local Business Opportunities:' : 'शीर्ष 3 संभावित व्यवसाय अवसर:'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {data.top3Opportunities.map((t: any, i: number) => (
                      <div key={t.slug} className="rounded-xl bg-forest-tint/40 p-2.5 border border-forest/15 text-xs">
                        <div className="font-extrabold text-forest">#{i + 1} {lt(t.name, language)} ({t.scoreOutOf100}/100)</div>
                        <div className="text-[10px] text-charcoal-muted mt-0.5">{lt(t.whyItMightWork, language)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Competitor Comparison Table */}
          {(manualList.length > 0 || (data.competitorsData?.competitors || []).length > 0) && (
            <div className="card-surface p-4 space-y-2.5 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-forest">
                  {language === 'gu' ? 'હરીફ સરખામણી કોષ્ટક' : language === 'en' ? 'Competitor Comparison Table' : 'प्रतिस्पर्धी तुलना तालिका'}
                </h3>
                <div className="text-[11px] font-bold text-charcoal-muted">
                  {language === 'gu' ? 'નકશામાં:' : language === 'hi' ? 'मैप पर:' : 'Mapped:'} {(data.competitorsData?.competitors || []).length} |{' '}
                  {language === 'gu' ? 'ચકાસાયેલ:' : language === 'hi' ? 'सत्यापित:' : 'Verified:'} {manualList.filter((m) => m.verificationStatus === 'USER_VERIFIED').length} |{' '}
                  {language === 'gu' ? 'બંધ:' : language === 'hi' ? 'बंद:' : 'Closed:'} {manualList.filter((m) => m.verificationStatus === 'CLOSED').length}
                </div>
              </div>
              <table className="w-full text-xs text-left min-w-[560px]">
                <thead className="bg-forest-tint text-forest">
                  <tr>
                    <th className="py-2 px-2.5 rounded-l-lg">{language === 'en' ? 'Business' : language === 'gu' ? 'વ્યવસાય' : 'व्यवसाय'}</th>
                    <th className="py-2 px-2.5">{language === 'en' ? 'Distance' : language === 'gu' ? 'અંતર' : 'दूरी'}</th>
                    <th className="py-2 px-2.5">{language === 'en' ? 'Products' : language === 'gu' ? 'વસ્તુઓ' : 'उत्पाद'}</th>
                    <th className="py-2 px-2.5">{language === 'en' ? 'Price' : language === 'gu' ? 'ભાવ' : 'दाम'}</th>
                    <th className="py-2 px-2.5">{language === 'en' ? 'Delivery' : language === 'gu' ? 'ડિલિવરી' : 'डिलीवरी'}</th>
                    <th className="py-2 px-2.5 rounded-r-lg">{language === 'en' ? 'Status' : language === 'gu' ? 'સ્થિતિ' : 'स्थिति'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/10">
                  <tr className="bg-emerald-50/70 font-bold">
                    <td className="py-2 px-2.5 text-forest">
                      {draft.selectedBusinessTitle || data.businessCategory.name[language]} (
                      {language === 'gu' ? 'તમારો' : language === 'hi' ? 'आपका' : 'Yours'})
                    </td>
                    <td className="py-2 px-2.5">0 km</td>
                    <td className="py-2 px-2.5">{language === 'gu' ? 'સંપૂર્ણ શ્રેણી' : language === 'hi' ? 'पूरी रेंज' : 'Full range'}</td>
                    <td className="py-2 px-2.5">{formatINR(draft.sellingPrice)}</td>
                    <td className="py-2 px-2.5">{language === 'gu' ? 'આયોજિત ✓' : language === 'hi' ? 'योजनाबद्ध ✓' : 'Planned ✓'}</td>
                    <td className="py-2 px-2.5"><ProvenanceBadge type="USER_PROVIDED" /></td>
                  </tr>
                  {manualList.slice(0, 4).map((mc) => (
                    <tr key={mc.id}>
                      <td className="py-2 px-2.5 font-semibold">{mc.name}</td>
                      <td className="py-2 px-2.5">{mc.distanceKm} km</td>
                      <td className="py-2 px-2.5">{mc.products || '—'}</td>
                      <td className="py-2 px-2.5">{mc.sellingPrice ? `₹${mc.sellingPrice}` : '—'}</td>
                      <td className="py-2 px-2.5">{mc.delivery ? '✓' : '—'}</td>
                      <td className="py-2 px-2.5">
                        {mc.verificationStatus === 'CLOSED'
                          ? language === 'gu' ? 'બંધ' : language === 'hi' ? 'बंद' : 'CLOSED'
                          : mc.verificationStatus === 'UNVERIFIED'
                          ? language === 'gu' ? 'ચકાસવાનું બાકી' : language === 'hi' ? 'असत्यापित' : 'UNVERIFIED'
                          : language === 'gu' ? 'ચકાસાયેલ' : language === 'hi' ? 'सत्यापित' : 'USER VERIFIED'}
                      </td>
                    </tr>
                  ))}
                  {(data.competitorsData?.competitors || []).slice(0, 3).map((c: any) => (
                    <tr key={c.id}>
                      <td className="py-2 px-2.5 font-semibold">{c.name}</td>
                      <td className="py-2 px-2.5">{c.distanceKm} km</td>
                      <td className="py-2 px-2.5">{c.category}</td>
                      <td className="py-2 px-2.5">—</td>
                      <td className="py-2 px-2.5">—</td>
                      <td className="py-2 px-2.5">
                        {language === 'gu' ? 'નકશા પર (OSM)' : language === 'hi' ? 'मैप पर (OSM)' : 'MAPPED (OSM)'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAM / SAM / Initial Segment Market Size */}
          {pricingData?.marketSize && (
            <div className="card-surface p-4 space-y-2 border border-saffron/40 bg-amber-50/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-amber-950">
                  {language === 'gu'
                    ? 'બજાર કદ અંદાજ (TAM / SAM / પ્રારંભિક લક્ષ્ય)'
                    : language === 'en'
                    ? 'Local Market Size (TAM / SAM / Initial Segment)'
                    : 'स्थानीय बाजार आकार (TAM / SAM / शुरुआती लक्ष्य)'}
                </h3>
                <ProvenanceBadge type="MODEL_ESTIMATE" />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-white p-2 border border-saffron/30">
                  <div className="text-[10px] font-bold text-charcoal-muted">
                    {language === 'gu' ? 'કુલ બજાર (TAM / મહિનો)' : language === 'hi' ? 'कुल बाजार (TAM / माह)' : 'TAM / mo'}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-charcoal">{formatINR(pricingData.marketSize.totalAddressableMarketMonthly)}</div>
                </div>
                <div className="rounded-xl bg-white p-2 border border-saffron/30">
                  <div className="text-[10px] font-bold text-charcoal-muted">
                    {language === 'gu' ? 'પહોંચ યોગ્ય (SAM / મહિનો)' : language === 'hi' ? 'पहुंच योग्य (SAM / माह)' : 'SAM / mo'}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-forest">{formatINR(pricingData.marketSize.serviceableMarketMonthly)}</div>
                </div>
                <div className="rounded-xl bg-forest-tint p-2 border border-forest/20">
                  <div className="text-[10px] font-bold text-forest">
                    {language === 'gu' ? 'શરૂઆતી લક્ષ્ય / મહિનો' : language === 'hi' ? 'शुरुआती लक्ष्य / माह' : 'Initial / mo'}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-forest">{formatINR(pricingData.marketSize.estimatedMonthlySalesOpportunity)}</div>
                </div>
              </div>
              <div className="text-[11px] text-amber-900">{lt(pricingData.marketSize.disclaimer, language)}</div>

              {pricingData.margins && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs pt-1">
                  <div className="rounded-xl bg-white p-2 border border-forest/15">
                    <div className="text-[10px] font-bold text-charcoal-muted flex items-center justify-center gap-1">
                      {language === 'gu' ? 'કુલ માર્જિન' : language === 'en' ? 'Gross Margin' : 'सकल मार्जिन'}
                      <ExplainButton concept="grossMargin" compact />
                    </div>
                    <div className="text-sm font-extrabold text-forest">{pricingData.margins.grossMarginPct}%</div>
                  </div>
                  <div className="rounded-xl bg-white p-2 border border-forest/15">
                    <div className="text-[10px] font-bold text-charcoal-muted">
                      {language === 'gu' ? 'ચોખ્ખો માર્જિન' : language === 'en' ? 'Net Margin' : 'शुद्ध मार्जिन'}
                    </div>
                    <div className="text-sm font-extrabold text-forest">{pricingData.margins.netMarginPct}%</div>
                  </div>
                  <div className="rounded-xl bg-white p-2 border border-forest/15">
                    <div className="text-[10px] font-bold text-charcoal-muted">
                      {language === 'gu' ? 'પડતર ખર્ચ' : language === 'en' ? 'Landed Cost' : 'कुल लागत'}
                    </div>
                    <div className="text-sm font-extrabold text-charcoal">{formatINR(pricingData.costBreakdown?.landedUnitCost)}</div>
                  </div>
                  <div className="rounded-xl bg-white p-2 border border-forest/15">
                    <div className="text-[10px] font-bold text-charcoal-muted">
                      {language === 'gu' ? 'શ્રેષ્ઠ ભાવ' : language === 'en' ? 'Suggested Price' : 'सुझाया दाम'}
                    </div>
                    <div className="text-sm font-extrabold text-forest">{formatINR(pricingData.recommendedPricing?.standard?.price)}</div>
                  </div>
                </div>
              )}
              {pricingData.pricingRecommendation && (
                <div className="rounded-xl bg-forest-tint/50 border border-forest/15 p-2.5 text-xs font-semibold text-forest">
                  {lt(pricingData.pricingRecommendation, language)}
                </div>
              )}

              {(pricingData.observedPrices || []).length > 0 && (
                <div className="pt-2 border-t border-saffron/30 space-y-1.5 overflow-x-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-amber-950">
                      {language === 'gu'
                        ? 'સંદર્ભ મંડી / બજાર ભાવ (ઐતિહાસિક સ્નેપશોટ)'
                        : language === 'en'
                        ? 'Published Reference Market Prices'
                        : 'प्रकाशित संदर्भ मंडी / बाजार भाव'}
                    </span>
                    <ProvenanceBadge
                      type={pricingData.agmarknetStatus === 'LIVE_DATA_LOADED' ? 'VERIFIED_DATA' : 'HISTORICAL_DATA'}
                    />
                  </div>
                  <table className="w-full text-[11px] text-left min-w-[440px]">
                    <thead className="bg-amber-100/70 text-amber-950">
                      <tr>
                        <th className="py-1.5 px-2 rounded-l-lg">{language === 'gu' ? 'વસ્તુ' : language === 'en' ? 'Item' : 'वस्तु'}</th>
                        <th className="py-1.5 px-2">{language === 'gu' ? 'એકમ' : language === 'en' ? 'Unit' : 'इकाई'}</th>
                        <th className="py-1.5 px-2 text-right">{language === 'gu' ? 'રેન્જ' : language === 'en' ? 'Range' : 'रेंज'}</th>
                        <th className="py-1.5 px-2 text-right">{language === 'gu' ? 'સરેરાશ' : language === 'en' ? 'Avg' : 'औसत'}</th>
                        <th className="py-1.5 px-2 rounded-r-lg">{language === 'gu' ? 'સ્ત્રોત' : language === 'en' ? 'Source' : 'स्रोत'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-saffron/20">
                      {pricingData.observedPrices.slice(0, 6).map((p: any, idx: number) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-2 font-bold text-charcoal">{p.productName}</td>
                          <td className="py-1.5 px-2 text-charcoal-muted">{p.unit}</td>
                          <td className="py-1.5 px-2 text-right">₹{p.minPrice}–₹{p.maxPrice}</td>
                          <td className="py-1.5 px-2 text-right font-extrabold text-forest">₹{p.avgPrice}</td>
                          <td className="py-1.5 px-2 text-charcoal-muted">{p.source} ({p.priceType})</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Data Sources & Seasonal Risk */}
          <div className="card-surface p-4 sm:p-5 space-y-3 border border-forest/15">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <CloudRain className="h-5 w-5 text-forest shrink-0 mt-0.5" />
              <div>
                <b>{language === 'en' ? 'Seasonal & Supply-Chain Risk' : language === 'gu' ? 'મોસમ અને સપ્લાય જોખમ' : 'मौसम और सप्लाई जोखिम'} ({data.seasonalAndSupplyRisks.riskLevel}):</b>{' '}
                {lt(data.seasonalAndSupplyRisks, language)}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] pt-1">
              {(data.sourceAttribution || []).map((s: any, idx: number) => (
                <div key={idx} className="rounded-xl bg-offwhite p-2.5 border border-forest/10">
                  <div className="font-extrabold text-charcoal flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" /> {s.label}
                  </div>
                  <div className="text-charcoal-muted mt-0.5">{s.detail}</div>
                  {s.confidence && <div className="font-bold text-forest mt-0.5">{s.confidence}</div>}
                </div>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <a
              href="/feasibility"
              className="btn-primary !py-3 !px-6 text-sm sm:text-base shadow-lift"
            >
              {language === 'gu'
                ? 'આગળનું પગલું: વ્યવસાય તપાસ અને 3D સેટઅપ →'
                : language === 'en'
                ? 'Next: Check Feasibility & 3D Setup →'
                : 'अगला कदम: व्यवसाय जाँच और 3D सेटअप →'}
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
