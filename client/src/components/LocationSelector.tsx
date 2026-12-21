import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Navigation,
  Search,
  CheckCircle2,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { SelectedLocationInfo } from '../types';
import { MicButton } from './VoiceControls';

interface Props {
  onConfirm?: (loc: SelectedLocationInfo) => void;
  compact?: boolean;
}

export const LocationSelector: React.FC<Props> = ({ onConfirm, compact = false }) => {
  const { language, draft, updateDraft } = useApp();
  const [tab, setTab] = useState<'gps' | 'search' | 'dropdown'>('dropdown');

  // States / Districts / Talukas
  const [states, setStates] = useState<Array<{ code: string; name: { en: string; hi: string; gu: string } }>>([]);
  const [districts, setDistricts] = useState<Array<{ name: string; lat: number | null; lng: number | null; talukas: string[] }>>([]);
  const [stateCode, setStateCode] = useState('GJ');
  const [districtName, setDistrictName] = useState('');
  const [talukaName, setTalukaName] = useState('');
  const [villageText, setVillageText] = useState(draft.selectedLocation?.villageOrTown || '');

  // Search / PIN
  const [searchQuery, setSearchQuery] = useState('');
  const [pincode, setPincode] = useState('');
  const [results, setResults] = useState<SelectedLocationInfo[]>([]);
  const [searching, setSearching] = useState(false);

  // GPS
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsCandidate, setGpsCandidate] = useState<SelectedLocationInfo | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.getStates().then((r) => setStates(r.states)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!stateCode) return;
    api
      .getDistricts(stateCode)
      .then((r) => {
        setDistricts(r.districts);
        setDistrictName('');
        setTalukaName('');
      })
      .catch(() => {});
  }, [stateCode]);

  const selectedDistrictObj = districts.find((d) => d.name === districtName);
  const selectedStateObj = states.find((s) => s.code === stateCode);

  const applyConfirmedLocation = (loc: SelectedLocationInfo) => {
    const label = [loc.villageOrTown, loc.taluka, loc.district, loc.state]
      .filter((x, i, arr) => Boolean(x) && arr.indexOf(x) === i)
      .join(', ');
    updateDraft({
      locationName: label || loc.displayName,
      selectedLocation: loc,
    });
    setGpsCandidate(null);
    setErr(null);
    setMsg(
      language === 'gu'
        ? `લોકેશન સેટ થયું: ${label}`
        : language === 'en'
        ? `Location confirmed: ${label}`
        : `लोकेशन सेट हो गई: ${label}`
    );
    if (onConfirm) onConfirm(loc);
  };

  const clearLocation = () => {
    updateDraft({ locationName: '', selectedLocation: null });
    setGpsCandidate(null);
    setVillageText('');
    setMsg(null);
    setErr(null);
  };

  const handleUseGps = () => {
    setErr(null);
    setMsg(null);
    setGpsCandidate(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErr(
        language === 'gu'
          ? 'આ બ્રાઉઝરમાં GPS ઉપલબ્ધ નથી. કૃપા કરીને નીચે ગામ પસંદ કરો.'
          : language === 'en'
          ? 'GPS is not supported in this browser. Please select your location manually.'
          : 'इस ब्राउज़र में GPS उपलब्ध नहीं है। कृपया अपना स्थान मैनुअल चुनें।'
      );
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGpsAccuracy(Math.round(accuracy));
        try {
          const { place } = await api.reverseGeocode(latitude, longitude);
          setGpsCandidate(place);
        } catch {
          setGpsCandidate({
            displayName: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
            villageOrTown: language === 'hi' ? 'वर्तमान स्थान' : language === 'gu' ? 'વર્તમાન સ્થળ' : 'Current Location',
            district: '',
            state: 'India',
            lat: latitude,
            lng: longitude,
            source: 'GPS_REVERSE_GEOCODE',
            isApproximate: true,
          });
        } finally {
          setGpsLoading(false);
        }
      },
      (geoErr) => {
        setGpsLoading(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setErr(
            language === 'gu'
              ? 'લોકેશન પરવાનગી મળી નથી. બ્રાઉઝર સેટિંગમાં Location Allow કરો અથવા મેન્યુઅલ પસંદ કરો.'
              : language === 'en'
              ? 'Location permission denied. Allow Location access in your browser or choose manually.'
              : 'लोकेशन अनुमति नहीं मिली। ब्राउज़र में Location Allow करें या नीचे से चुनें।'
          );
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setErr(
            language === 'gu'
              ? 'GPS બંધ છે અથવા સિગ્નલ નથી. કૃપા કરીને GPS ચાલુ કરો અથવા મેન્યુઅલ પસંદ કરો.'
              : language === 'en'
              ? 'GPS appears disabled or unavailable. Enable GPS or select your village manually.'
              : 'GPS बंद है या सिग्नल नहीं मिल रहा। कृपया GPS चालू करें या नीचे से चुनें।'
          );
        } else {
          setErr(
            language === 'gu'
              ? 'લોકેશન મળવામાં વધુ સમય લાગ્યો. ફરી પ્રયાસ કરો અથવા નીચે પસંદ કરો.'
              : language === 'en'
              ? 'Location request timed out. Try again or pick manually.'
              : 'लोकेशन मिलने में ज़्यादा समय लगा। दोबारा प्रयास करें या मैनुअल चुनें।'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const handlePincodeLookup = async () => {
    const clean = pincode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      setErr(
        language === 'gu'
          ? 'કૃપા કરીને 6 અંકનો સાચો પિન કોડ દાખલ કરો.'
          : language === 'en'
          ? 'Please enter a valid 6-digit Indian PIN code.'
          : 'कृपया 6 अंकों का सही पिन कोड दर्ज करें।'
      );
      return;
    }
    setSearching(true);
    setErr(null);
    try {
      const res = await api.lookupPincode(clean);
      setResults(res.places || []);
      if (res.places.length === 0) setErr(res.message);
    } catch {
      setErr(language === 'en' ? 'PIN code lookup failed.' : 'पिन कोड खोज अभी उपलब्ध नहीं है।');
    } finally {
      setSearching(false);
    }
  };

  const handleNameSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (q.length < 2) return;
    setSearching(true);
    setErr(null);
    try {
      const res = await api.searchLocations(q);
      setResults(res.results || []);
      if (res.results.length === 0) {
        setErr(
          language === 'en'
            ? 'No exact match found. You can still type your village name manually.'
            : 'सटीक मिलान नहीं मिला — आप अपना गाँव सीधे लिखकर आगे बढ़ सकते हैं।'
        );
      }
    } catch {
      setErr(language === 'en' ? 'Location search unavailable right now.' : 'लोकेशन खोज अभी उपलब्ध नहीं है।');
    } finally {
      setSearching(false);
    }
  };

  const handleDropdownConfirm = () => {
    const stName = selectedStateObj?.name.en || 'Gujarat';
    const dObj = selectedDistrictObj;
    const village = villageText.trim() || talukaName || districtName || stName;
    const loc: SelectedLocationInfo = {
      displayName: [village, talukaName, districtName, stName].filter(Boolean).join(', '),
      villageOrTown: village,
      taluka: talukaName || undefined,
      district: districtName || stName,
      state: stName,
      lat: dObj?.lat ?? 23.2599,
      lng: dObj?.lng ?? 77.4126,
      source: 'INTERNAL_DISTRICT_INDEX',
      isApproximate: true,
    };
    applyConfirmedLocation(loc);
  };

  return (
    <div className={`space-y-4 ${compact ? '' : 'card-surface p-4 sm:p-5 border border-forest/15'}`}>
      {/* Active confirmed location pill */}
      {draft.locationName && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-forest-tint px-3.5 py-2.5 border border-forest/20">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-forest min-w-0">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{draft.locationName}</span>
          </div>
          <button
            type="button"
            onClick={clearLocation}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-charcoal-muted hover:text-rose-700"
          >
            <X className="h-3.5 w-3.5" />
            {language === 'gu' ? 'બદલો' : language === 'en' ? 'Clear' : 'बदलें'}
          </button>
        </div>
      )}

      {/* Prominent GPS Button */}
      <button
        type="button"
        onClick={handleUseGps}
        disabled={gpsLoading}
        className="w-full btn-saffron !py-3 text-sm sm:text-base"
      >
        {gpsLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Navigation className="h-5 w-5" />}
        <span>
          {language === 'gu'
            ? 'મારું વર્તમાન લોકેશન વાપરો'
            : language === 'en'
            ? 'Use My Current Location'
            : 'मेरी वर्तमान लोकेशन इस्तेमाल करें'}
        </span>
      </button>

      {/* GPS Privacy Note */}
      <div className="flex items-start gap-1.5 text-[11px] text-charcoal-muted leading-snug">
        <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0 mt-0.5" />
        <span>
          {language === 'gu'
            ? 'માત્ર તમે દબાવો ત્યારે જ લોકેશન લેવામાં આવે છે; સતત ટ્રેકિંગ થતું નથી.'
            : language === 'en'
            ? 'Only requested when you tap above; never continuously tracked; clear anytime.'
            : 'लोकेशन केवल आपके अनुमति देने पर ली जाती है; लगातार ट्रैक नहीं किया जाता।'}
        </span>
      </div>

      {/* GPS Confirmation Card */}
      {gpsCandidate && (
        <div className="rounded-2xl bg-emerald-50 border-2 border-forest p-3.5 space-y-2.5">
          <div className="text-xs font-extrabold text-forest">
            {language === 'gu'
              ? 'મળેલું લોકેશન — શું આ સાચું છે?'
              : language === 'en'
              ? 'Detected Location — Please Confirm'
              : 'मिली हुई लोकेशन — कृपया पुष्टि करें'}
          </div>
          <div className="text-sm font-bold text-charcoal">{gpsCandidate.displayName}</div>
          {gpsAccuracy && gpsAccuracy > 1500 && (
            <div className="text-[11px] font-semibold text-amber-800">
              {language === 'en'
                ? `Low GPS accuracy (~${Math.round(gpsAccuracy / 1000)} km). You can refine manually.`
                : `GPS सटीकता कम है (~${Math.round(gpsAccuracy / 1000)} किमी)। आप मैनुअल सुधार कर सकते हैं।`}
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => applyConfirmedLocation(gpsCandidate)}
              className="btn-primary flex-1 !py-2 !text-xs sm:!text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              {language === 'gu' ? 'હા, આ લોકેશન વાપરો' : language === 'en' ? 'Confirm & Use' : 'हाँ, यही चुनें'}
            </button>
            <button
              type="button"
              onClick={() => setGpsCandidate(null)}
              className="btn-secondary !py-2 !px-3 !text-xs"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-offwhite p-1 border border-forest/10">
        {[
          {
            id: 'dropdown' as const,
            hi: 'राज्य / जिला / तालुका',
            gu: 'રાજ્ય / જિલ્લો / તાલુકો',
            en: 'State / District',
          },
          {
            id: 'search' as const,
            hi: 'नाम / पिन कोड खोजें',
            gu: 'નામ / પિન કોડ શોધો',
            en: 'Search / PIN Code',
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setErr(null);
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
              tab === t.id ? 'bg-forest text-cream shadow-sm' : 'text-charcoal-muted hover:bg-forest-tint'
            }`}
          >
            {t[language]}
          </button>
        ))}
      </div>

      {/* Cascading India Dropdowns */}
      {tab === 'dropdown' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
              {language === 'gu' ? 'રાજ્ય / કેન્દ્રશાસિત પ્રદેશ' : language === 'en' ? 'State / UT' : 'राज्य / केंद्र शासित प्रदेश'}
            </label>
            <select
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="input-friendly !min-h-[46px] !py-2"
            >
              {states.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name[language]} ({s.name.en})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
              {language === 'gu' ? 'જિલ્લો' : language === 'en' ? 'District' : 'जिला'}
            </label>
            <select
              value={districtName}
              onChange={(e) => {
                setDistrictName(e.target.value);
                setTalukaName('');
              }}
              className="input-friendly !min-h-[46px] !py-2"
            >
              <option value="">
                {language === 'gu' ? '-- જિલ્લો પસંદ કરો --' : language === 'en' ? '-- Select District --' : '-- जिला चुनें --'}
              </option>
              {districts.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
              {language === 'gu' ? 'તાલુકો / બ્લોક (વૈકલ્પિક)' : language === 'en' ? 'Taluka / Block (optional)' : 'तालुका / तहसील / ब्लॉक (वैकल्पिक)'}
            </label>
            {selectedDistrictObj && selectedDistrictObj.talukas.length > 0 ? (
              <select
                value={talukaName}
                onChange={(e) => setTalukaName(e.target.value)}
                className="input-friendly !min-h-[46px] !py-2"
              >
                <option value="">
                  {language === 'gu' ? '-- તાલુકો પસંદ કરો --' : language === 'en' ? '-- Select Taluka --' : '-- तालुका चुनें --'}
                </option>
                {selectedDistrictObj.talukas.map((tk) => (
                  <option key={tk} value={tk}>
                    {tk}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={talukaName}
                onChange={(e) => setTalukaName(e.target.value)}
                placeholder={language === 'gu' ? 'તાલુકો લખો' : language === 'en' ? 'Type taluka/tehsil' : 'तालुका/तहसील लिखें'}
                className="input-friendly !min-h-[46px] !py-2"
              />
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-charcoal-muted mb-1">
              {language === 'gu' ? 'ગામ / શહેરનું નામ' : language === 'en' ? 'Village / Town / City' : 'गाँव / कस्बा / शहर'}
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={villageText}
                onChange={(e) => setVillageText(e.target.value)}
                placeholder={language === 'gu' ? 'ગામનું નામ લખો' : language === 'en' ? 'Enter village or city' : 'गाँव का नाम लिखें'}
                className="input-friendly !min-h-[46px] !py-2 flex-1"
              />
              <MicButton onResult={(s) => setVillageText(s)} label="" size="sm" />
            </div>
          </div>

          <div className="sm:col-span-2">
            <button type="button" onClick={handleDropdownConfirm} className="btn-primary w-full !py-2.5 text-sm">
              <CheckCircle2 className="h-4 w-4" />
              {language === 'gu' ? 'આ સ્થળ પસંદ કરો' : language === 'en' ? 'Set This Location' : 'यह स्थान चुनें'}
            </button>
          </div>
        </div>
      )}

      {/* Search by Name OR 6-Digit PIN Code */}
      {(tab === 'search' || tab === 'gps') && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'gu'
                  ? 'ગામ અથવા શહેરનું નામ લખો'
                  : language === 'en'
                  ? 'Search village, town or district'
                  : 'गाँव, कस्बा या शहर का नाम लिखें'
              }
              className="input-friendly flex-1"
            />
            <MicButton
              onResult={(spoken) => {
                setSearchQuery(spoken);
                handleNameSearch(spoken);
              }}
              label=""
            />
            <button
              type="button"
              onClick={() => handleNameSearch()}
              disabled={searching}
              className="btn-primary !px-4"
              aria-label="Search"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={
                language === 'gu'
                  ? '6 અંકનો પિન કોડ (દા.ત. 388001)'
                  : language === 'en'
                  ? '6-digit PIN code (e.g. 388001)'
                  : '6 अंकों का पिन कोड (जैसे 388001)'
              }
              className="input-friendly flex-1"
            />
            <button type="button" onClick={handlePincodeLookup} disabled={searching} className="btn-secondary !px-4 text-xs sm:text-sm">
              PIN
            </button>
          </div>

          {results.length > 0 && (
            <div className="max-h-52 overflow-y-auto space-y-1.5 rounded-2xl bg-offwhite p-2 border border-forest/10">
              {results.map((r, i) => (
                <button
                  key={`${r.displayName}-${i}`}
                  type="button"
                  onClick={() => {
                    applyConfirmedLocation(r);
                    setResults([]);
                  }}
                  className="w-full text-left rounded-xl bg-white p-2.5 border border-forest/10 hover:border-forest hover:bg-forest-tint/40 transition-colors"
                >
                  <div className="text-xs sm:text-sm font-extrabold text-charcoal">{r.villageOrTown}</div>
                  <div className="text-[11px] text-charcoal-muted truncate">
                    {r.displayName}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {err && (
        <div className="rounded-xl bg-amber-100 border border-saffron p-2.5 text-xs font-semibold text-amber-950 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="rounded-xl bg-forest-tint border border-forest/20 p-2.5 text-xs font-bold text-forest flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
    </div>
  );
};
