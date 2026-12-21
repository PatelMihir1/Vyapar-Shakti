import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Wallet,
  Briefcase,
  Home as HomeIcon,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  BookmarkCheck,
  Scale,
  AlertTriangle,
  Sparkles,
  Lightbulb,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { demandLabel, formatINR, lt, UI_TEXT } from '../i18n/translations';
import { RecommendationItem } from '../types';
import { MicButton, SpeakButton } from '../components/VoiceControls';
import { LocationSelector } from '../components/LocationSelector';
import { JourneyStepper } from '../components/JourneyStepper';
import { ExplainButton } from '../components/ExplainButton';

const parseSpokenAmount = (spoken: string): number | null => {
  const clean = spoken.toLowerCase().replace(/,/g, '');
  const m = clean.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|लाख|લાખ|hazar|हजार|हज़ार|હજાર|k)?/i);
  if (!m) return null;
  const num = parseFloat(m[1]);
  const unit = (m[2] || '').toLowerCase();
  if (['lakh', 'lac', 'लाख', 'લાખ'].includes(unit)) return Math.round(num * 100000);
  if (['hazar', 'हजार', 'हज़ार', 'હજાર', 'k'].includes(unit)) return Math.round(num * 1000);
  return Math.round(num);
};

export const FindBusinessPage: React.FC = () => {
  const { language, draft, updateDraft, categories, user, setLastHelpText } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialStep = Math.min(4, Math.max(1, Number(searchParams.get('step')) || 1));
  const [step, setStep] = useState(initialStep);
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [methodology, setMethodology] = useState<any | null>(null);
  const [bucketFilter, setBucketFilter] = useState<'ALL' | 'SUITABLE' | 'NEEDS_VERIFICATION' | 'HIGH_RISK'>('ALL');
  const [dataNotice, setDataNotice] = useState<{ hi: string; gu: string; en: string } | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const questions = [
    {
      hi: 'आप अपना व्यवसाय कहाँ शुरू करना चाहते हैं?',
      gu: 'તમે તમારો વ્યવસાય ક્યાં શરૂ કરવા માંગો છો?',
      en: 'Where do you want to start your business?',
    },
    {
      hi: 'आपके पास अभी कितने पैसे (स्वयं का योगदान) हैं?',
      gu: 'તમારી પાસે અત્યારે કેટલા પૈસા (પોતાનું યોગદાન) છે?',
      en: 'How much money (your own margin) do you have?',
    },
    {
      hi: 'आप किस प्रकार का व्यवसाय करना चाहते हैं?',
      gu: 'તમે કયા પ્રકારનો વ્યવસાય કરવા માંગો છો?',
      en: 'What type of business interests you?',
    },
    {
      hi: 'क्या आपके पास व्यवसाय के लिए जगह उपलब्ध है?',
      gu: 'શું તમારી પાસે વ્યવસાય માટે જગ્યા ઉપલબ્ધ છે?',
      en: 'Do you already have a space or shop available?',
    },
  ];

  useEffect(() => {
    if (step <= 4) {
      setLastHelpText(lt(questions[step - 1], language));
    }
  }, [step, language]);

  const runDiscovery = async (overrideBusinessType?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const bType = overrideBusinessType === null ? undefined : overrideBusinessType ?? (draft.businessType || undefined);
      const res: any = await api.discoverBusinesses({
        locationName: draft.locationName || 'India',
        availableMargin: Number(draft.availableMargin) || 100000,
        businessType: bType,
        hasSpace: draft.hasSpace ?? undefined,
        existingEquipment: draft.existingEquipment || undefined,
        preferredScale: draft.preferredScale,
        competitorCount: draft.observedCompetitorsCount ?? null,
        experienceLevel: draft.experienceLevel,
        language,
      });
      setRecommendations(res.recommendations);
      setMethodology(res.scoringMethodology || null);
      setDataNotice(res.dataNotice);
      setBucketFilter('ALL');
      setStep(5);
    } catch (e: any) {
      setError(e.message || 'Could not load recommendations.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProgress = async () => {
    setSaveMessage(null);
    try {
      const res = await api.savePlan({
        title: `${draft.locationName || 'Village'} - ${draft.businessType || 'Business Plan'}`,
        status: step === 5 ? 'COMPLETED' : 'IN_PROGRESS',
        currentStep: step,
        language,
        locationName: draft.locationName,
        availableMargin: draft.availableMargin,
        businessType: draft.businessType,
        hasSpace: draft.hasSpace,
        experienceLevel: draft.experienceLevel,
      });
      updateDraft({ planId: res.plan.id });
      setSaveMessage(
        user
          ? language === 'en'
            ? 'Saved to your account!'
            : language === 'gu'
            ? 'તમારા ખાતામાં સેવ થયું!'
            : 'आपके खाते में सेव हो गया!'
          : language === 'en'
          ? 'Saved locally (log in anytime to sync across devices).'
          : language === 'gu'
          ? 'તમારા ઉપકરણ પર સેવ થઈ ગયું!'
          : 'आपके डिवाइस पर सेव हो गया है!'
      );
    } catch {
      setSaveMessage(
        language === 'en'
          ? 'Saved on this device.'
          : language === 'gu'
          ? 'આ ઉપકરણ પર સુરક્ષિત છે.'
          : 'इस डिवाइस पर सुरक्षित है।'
      );
    }
  };

  const selectBusiness = (item: RecommendationItem, nextRoute: string) => {
    updateDraft({
      businessType: item.slug,
      selectedBusinessTitle: lt(item.businessTitle, language),
      dailyCustomers: item.defaults.dailyCustomers,
      sellingPrice: item.defaults.sellingPrice,
      productCost: item.defaults.unitCost,
      rent: item.defaults.monthlyFixed.rent,
      electricity: item.defaults.monthlyFixed.electricity,
      transport: item.defaults.monthlyFixed.transport,
      employees: item.defaults.monthlyFixed.employees,
      otherExpenses: item.defaults.monthlyFixed.other,
    });
    navigate(nextRoute);
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const comparedItems = recommendations.filter((r) => compareIds.includes(r.categoryId));

  const capitalPresets = [
    { val: 10000, label: '₹10,000' },
    { val: 14000, label: '₹14,000' },
    { val: 25000, label: '₹25,000' },
    { val: 50000, label: '₹50,000' },
    { val: 100000, label: '₹1,00,000' },
    { val: 250000, label: '₹2,50,000' },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <JourneyStepper
        currentStep={step <= 1 ? 1 : step === 2 ? 2 : 3}
        onStepClick={(s) => setStep(s)}
      />

      {/* Header + Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest">
            {lt(UI_TEXT.nav.findBusiness, language)}
          </h1>
          <p className="text-sm text-charcoal-muted">
            {step <= 4
              ? language === 'en'
                ? `Step ${step} of 4 — one simple question at a time`
                : language === 'gu'
                ? `પગલું ${step} / 4 — એક સમયે એક સરળ પ્રશ્ન`
                : `चरण ${step} / 4 — एक बार में एक सरल सवाल`
              : language === 'en'
              ? 'Personalized recommendations grouped by suitability & risk'
              : language === 'gu'
              ? 'તમારી માહિતી મુજબ યોગ્યતા અને જોખમ પ્રમાણે સૂચવેલા વ્યવસાયો'
              : 'आपकी जानकारी के अनुसार उपयुक्तता व जोखिम के आधार पर सुझाए गए व्यवसाय'}
          </p>
        </div>
        <button type="button" onClick={handleSaveProgress} className="btn-secondary !py-2 !px-4 !text-sm">
          <BookmarkCheck className="h-4 w-4" />
          {lt(UI_TEXT.common.save, language)}
        </button>
      </div>

      {saveMessage && (
        <div className="rounded-2xl bg-forest-tint border border-forest/20 px-4 py-2.5 text-sm font-bold text-forest flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {saveMessage}
        </div>
      )}

      {/* Progress Bar */}
      <div className="h-3 w-full rounded-full bg-forest-tint overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-forest to-saffron transition-all duration-500"
          style={{ width: `${Math.min(100, (step / 4) * 100)}%` }}
        />
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm font-semibold text-red-800">
          {error}
        </div>
      )}

      {/* ONE-QUESTION-AT-A-TIME WIZARD */}
      {step <= 4 && (
        <div className="card-surface p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-xl sm:text-2xl font-extrabold text-charcoal leading-snug">
              {lt(questions[step - 1], language)}
            </h2>
            <SpeakButton text={lt(questions[step - 1], language)} />
          </div>

          {step === 1 && (
            <LocationSelector compact />
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-forest-tint p-5 text-center border border-forest/15">
                <div className="text-xs font-bold uppercase text-forest/80 flex items-center justify-center gap-2">
                  <span>
                    {language === 'en'
                      ? 'Your Available Margin (10%)'
                      : language === 'gu'
                      ? 'તમારું ઉપલબ્ધ યોગદાન (10%)'
                      : 'आपका उपलब्ध योगदान (10%)'}
                  </span>
                  <ExplainButton concept="marginMoney" compact />
                </div>
                <div className="text-4xl font-extrabold text-forest mt-1">
                  {formatINR(draft.availableMargin)}
                </div>
                <div className="text-sm font-semibold text-charcoal-muted mt-1">
                  →{' '}
                  {language === 'en'
                    ? 'Indicative 90:10 Project Cost:'
                    : language === 'gu'
                    ? 'સંભવિત પ્રોજેક્ટ ખર્ચ:'
                    : 'संभावित परियोजना लागत:'}{' '}
                  <span className="text-charcoal font-extrabold">
                    {formatINR(Math.min(draft.availableMargin * 10, 5000000))}
                  </span>
                </div>
              </div>

              <input
                type="range"
                min={5000}
                max={600000}
                step={1000}
                value={draft.availableMargin}
                onChange={(e) => updateDraft({ availableMargin: Number(e.target.value) })}
                className="apna-slider w-full"
              />

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Wallet className="h-5 w-5 text-forest absolute left-3.5 top-3.5" />
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={draft.availableMargin}
                    onChange={(e) => updateDraft({ availableMargin: Number(e.target.value) || 0 })}
                    className="input-friendly pl-11"
                  />
                </div>
                <MicButton
                  onResult={(spoken) => {
                    const parsed = parseSpokenAmount(spoken);
                    if (parsed) updateDraft({ availableMargin: parsed });
                  }}
                  label={lt(UI_TEXT.common.speak, language)}
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {capitalPresets.map((p) => (
                  <button
                    key={p.val}
                    type="button"
                    onClick={() => updateDraft({ availableMargin: p.val })}
                    className={`rounded-xl py-2.5 text-xs sm:text-sm font-bold border transition-colors ${
                      draft.availableMargin === p.val
                        ? 'bg-saffron text-charcoal border-saffron-dark'
                        : 'bg-offwhite text-charcoal border-forest/15 hover:bg-forest-tint'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              {/* Prominent "I don't know which business to start" option */}
              <button
                type="button"
                onClick={() => {
                  updateDraft({ businessType: '', selectedBusinessTitle: '' });
                  runDiscovery(null);
                }}
                disabled={loading}
                className="w-full rounded-2xl bg-gradient-to-r from-saffron-light via-amber-50 to-forest-tint border-2 border-saffron p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-left hover:shadow-lift transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-saffron text-charcoal shadow-sm">
                    <Lightbulb className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-base sm:text-lg font-extrabold text-charcoal">
                      {language === 'gu'
                        ? 'મને ખબર નથી કયો વ્યવસાય શરૂ કરું. મને સૂચનો આપો.'
                        : language === 'en'
                        ? "I don't know which business to start. Suggest businesses for me."
                        : 'मुझे नहीं पता कौन सा व्यवसाय शुरू करूँ। मेरे लिए व्यवसाय सुझाएं।'}
                    </div>
                    <div className="text-xs sm:text-sm text-charcoal-muted">
                      {language === 'gu'
                        ? 'તમારા ગામ અને મૂડી મુજબ સૌથી યોગ્ય વિકલ્પો તુરંત જુઓ.'
                        : language === 'en'
                        ? 'Instantly rank the best options for your capital & village.'
                        : 'अपनी पूंजी और गाँव के अनुसार सबसे उपयुक्त विकल्प तुरंत देखें।'}
                    </div>
                  </div>
                </div>
                <span className="btn-primary !min-h-[42px] !py-2 !px-4 !text-sm shrink-0">
                  <Sparkles className="h-4 w-4" />
                  {language === 'gu' ? 'સૂચવો' : language === 'en' ? 'Suggest' : 'सुझाएं'}
                </span>
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categories.map((cat) => {
                  const selected = draft.businessType === cat.slug;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => updateDraft({ businessType: cat.slug, selectedBusinessTitle: lt(cat.name, language) })}
                      className={`rounded-2xl overflow-hidden text-left border-2 transition-all ${
                        selected ? 'border-forest bg-forest-tint shadow-md scale-[1.02]' : 'border-forest/10 bg-white hover:border-forest/30'
                      }`}
                    >
                      <img src={cat.imagePath} alt={lt(cat.name, language)} className="h-24 w-full object-cover" loading="lazy" />
                      <div className="p-2.5">
                        <div className="text-xs sm:text-sm font-extrabold text-charcoal leading-tight">
                          {lt(cat.name, language)}
                        </div>
                        {selected && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-forest">
                            <CheckCircle2 className="h-3.5 w-3.5" />{' '}
                            {language === 'en' ? 'Selected' : language === 'gu' ? 'પસંદ કરેલ' : 'चुना गया'}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    val: true,
                    icon: HomeIcon,
                    hi: 'हाँ, मेरे पास दुकान या कमरा है',
                    gu: 'હા, મારી પાસે દુકાન કે રૂમ છે',
                    en: 'Yes, I have a shop or room',
                  },
                  {
                    val: false,
                    icon: Briefcase,
                    hi: 'नहीं, अभी जगह की व्यवस्था करनी है',
                    gu: 'ના, હજી જગ્યાની વ્યવસ્થા કરવાની છે',
                    en: 'No, I need to rent or start from home',
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = draft.hasSpace === opt.val;
                  return (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => updateDraft({ hasSpace: opt.val })}
                      className={`rounded-3xl p-6 text-left border-2 flex items-center gap-4 transition-all ${
                        active ? 'border-forest bg-forest-tint shadow-md' : 'border-forest/15 bg-offwhite hover:border-forest/35'
                      }`}
                    >
                      <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${active ? 'bg-forest text-cream' : 'bg-white text-forest'}`}>
                        <Icon className="h-7 w-7" />
                      </div>
                      <span className="text-base sm:text-lg font-extrabold text-charcoal">{lt(opt, language)}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="text-sm font-bold text-charcoal mb-2">
                  {language === 'en' ? 'Experience level' : language === 'gu' ? 'અનુભવ સ્તર' : 'आपका अनुभव'}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'BEGINNER' as const, hi: 'नया हूँ', gu: 'નવો છું', en: 'First time' },
                    { id: 'SOME' as const, hi: 'थोड़ा अनुभव', gu: 'થોડો અનુભવ', en: 'Some' },
                    { id: 'EXPERIENCED' as const, hi: 'अच्छा अनुभव', gu: 'સારો અનુભવ', en: 'Experienced' },
                  ].map((exp) => (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => updateDraft({ experienceLevel: exp.id })}
                      className={`rounded-2xl py-3 px-2 text-sm font-bold border-2 ${
                        draft.experienceLevel === exp.id
                          ? 'bg-forest text-cream border-forest'
                          : 'bg-white text-charcoal border-forest/15 hover:bg-forest-tint'
                      }`}
                    >
                      {lt(exp, language)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    {language === 'gu' ? 'વ્યવસાયનું કદ (વૈકલ્પિક)' : language === 'en' ? 'Preferred Scale (optional)' : 'व्यवसाय का आकार (वैकल्पिक)'}
                  </label>
                  <select
                    value={draft.preferredScale || 'SMALL'}
                    onChange={(e) => updateDraft({ preferredScale: e.target.value as any })}
                    className="input-friendly !min-h-[46px]"
                  >
                    <option value="MICRO">{language === 'gu' ? 'ખૂબ નાનો (Micro)' : language === 'en' ? 'Micro (very small)' : 'अति लघु (Micro)'}</option>
                    <option value="SMALL">{language === 'gu' ? 'નાનો (Small)' : language === 'en' ? 'Small village shop' : 'छोटा स्थानीय व्यवसाय'}</option>
                    <option value="GROWING">{language === 'gu' ? 'વધતો (Growing)' : language === 'en' ? 'Growing / Semi-urban' : 'बड़ा / अर्ध-शहरी स्तर'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-charcoal mb-1">
                    {language === 'gu' ? 'હાલના સાધનો (વૈકલ્પિક)' : language === 'en' ? 'Existing Equipment (optional)' : 'पहले से उपलब्ध उपकरण (वैकल्पिक)'}
                  </label>
                  <input
                    type="text"
                    value={draft.existingEquipment || ''}
                    onChange={(e) => updateDraft({ existingEquipment: e.target.value })}
                    placeholder={language === 'gu' ? 'દા.ત. ફ્રીજ, સિલાઈ મશીન' : language === 'en' ? 'e.g. fridge, sewing machine' : 'जैसे फ्रिज, सिलाई मशीन'}
                    className="input-friendly !min-h-[46px]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-forest/10">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="btn-secondary !py-3 !px-5 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              {lt(UI_TEXT.common.back, language)}
            </button>

            {step < 4 ? (
              <button type="button" onClick={() => setStep((s) => s + 1)} className="btn-primary !py-3 !px-7">
                {lt(UI_TEXT.common.next, language)}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={() => runDiscovery()} disabled={loading} className="btn-saffron !py-3.5 !px-7">
                <Sparkles className="h-5 w-5" />
                {loading
                  ? lt(UI_TEXT.common.loading, language)
                  : language === 'en'
                  ? 'Show My Best Options'
                  : language === 'gu'
                  ? 'મારા શ્રેષ્ઠ વિકલ્પો બતાવો'
                  : 'मेरे लिए सही व्यवसाय दिखाएं'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* RECOMMENDATIONS VIEW */}
      {step === 5 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary !py-2 !px-4 !text-sm">
              <ArrowLeft className="h-4 w-4" />
              {language === 'en' ? 'Change Answers' : language === 'gu' ? 'જવાબ બદલો' : 'उत्तर बदलें'}
            </button>
            <div className="badge-estimate">{lt(UI_TEXT.common.sourceEstimate, language)}</div>
          </div>

          {dataNotice && (
            <div className="rounded-2xl bg-amber-50 border border-saffron/50 p-4 text-sm text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <span>{lt(dataNotice, language)}</span>
            </div>
          )}

          {/* Scoring Methodology & Weights (NOT probability of success!) */}
          {methodology && (
            <div className="card-surface p-4 space-y-2.5 border border-forest/15 bg-offwhite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold text-forest flex items-center gap-1.5">
                  <HelpCircle className="h-4 w-4" />
                  {language === 'gu'
                    ? 'સ્કોરિંગ પદ્ધતિ અને વજન (100 માંથી)'
                    : language === 'en'
                    ? 'Explainable Scoring Methodology (100 pts)'
                    : 'स्कोरिंग पद्धति एवं भार (100 में से)'}
                </div>
                <ExplainButton concept="opportunityScore" compact />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center text-xs">
                {(methodology.weights || []).map((w: any) => (
                  <div key={w.key} className="rounded-xl bg-white p-2 border border-forest/10">
                    <div className="text-[11px] font-bold text-charcoal-muted">{lt(w, language)}</div>
                    <div className="text-sm font-extrabold text-forest">{w.max}%</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-charcoal-muted">{lt(methodology.note, language)}</p>
            </div>
          )}

          {/* 3 Recommendation Category Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'ALL' as const,
                count: recommendations.length,
                label: language === 'gu' ? 'બધા' : language === 'en' ? 'All Options' : 'सभी विकल्प',
              },
              {
                id: 'SUITABLE' as const,
                count: recommendations.filter((r) => r.bucket === 'SUITABLE').length,
                label: language === 'gu' ? 'યોગ્ય તકો' : language === 'en' ? 'Suitable Opportunities' : 'उपयुक्त अवसर',
              },
              {
                id: 'NEEDS_VERIFICATION' as const,
                count: recommendations.filter((r) => r.bucket === 'NEEDS_VERIFICATION').length,
                label: language === 'gu' ? 'વધુ તપાસ જરૂરી' : language === 'en' ? 'Needs Verification' : 'जाँच आवश्यक',
              },
              {
                id: 'HIGH_RISK' as const,
                count: recommendations.filter((r) => r.bucket === 'HIGH_RISK').length,
                label: language === 'gu' ? 'વધુ જોખમ / હાલ અયોગ્ય' : language === 'en' ? 'High Risk / Unsuitable' : 'उच्च जोखिम',
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBucketFilter(tab.id)}
                className={`rounded-full px-3.5 py-2 text-xs font-extrabold border-2 transition-colors ${
                  bucketFilter === tab.id
                    ? tab.id === 'HIGH_RISK'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : tab.id === 'NEEDS_VERIFICATION'
                      ? 'bg-saffron text-charcoal border-saffron-dark'
                      : 'bg-forest text-cream border-forest'
                    : 'bg-white text-charcoal border-forest/15 hover:bg-forest-tint'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {recommendations
              .filter((r) => bucketFilter === 'ALL' || r.bucket === bucketFilter)
              .map((item, idx) => (
              <div key={item.categoryId} className="card-surface overflow-hidden border-2 border-forest/10 flex flex-col">
                <div className="relative h-44 bg-forest-tint">
                  <img src={item.imagePath} alt={lt(item.name, language)} className="h-full w-full object-cover" loading="lazy" />
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-forest px-3 py-1 text-xs font-extrabold text-cream shadow-sm">
                      #{idx + 1} • {item.fitScore}/100
                    </span>
                    {item.bucket && (
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold shadow-sm ${
                          item.bucket === 'SUITABLE'
                            ? 'bg-emerald-100 text-emerald-950'
                            : item.bucket === 'HIGH_RISK'
                            ? 'bg-rose-100 text-rose-900'
                            : 'bg-amber-100 text-amber-950'
                        }`}
                      >
                        {item.bucket === 'SUITABLE'
                          ? language === 'gu' ? 'યોગ્ય' : language === 'en' ? 'Suitable' : 'उपयुक्त'
                          : item.bucket === 'HIGH_RISK'
                          ? language === 'gu' ? 'ઉચ્ચ જોખમ' : language === 'en' ? 'High Risk' : 'उच्च जोखिम'
                          : language === 'gu' ? 'તપાસ જરૂરી' : language === 'en' ? 'Verify' : 'जाँच करें'}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.categoryId)}
                    className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold shadow-sm transition-colors ${
                      compareIds.includes(item.categoryId)
                        ? 'bg-saffron text-charcoal'
                        : 'bg-white/95 text-charcoal hover:bg-saffron-light'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" />
                    {language === 'en' ? 'Compare' : language === 'gu' ? 'સરખાવો' : 'तुलना'}
                  </button>
                </div>

                <div className="p-5 space-y-3 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-extrabold text-charcoal">{lt(item.businessTitle, language)}</h3>
                      <div className="text-xs font-semibold text-forest">{lt(item.name, language)}</div>
                    </div>
                    <SpeakButton text={`${lt(item.businessTitle, language)}. ${lt(item.reason, language)}`} compact />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-offwhite p-2 border border-forest/10">
                      <div className="text-[10px] font-bold text-charcoal-muted">
                        {language === 'en' ? 'Est. Project' : language === 'gu' ? 'અંદાજિત ખર્ચ' : 'अनुमानित लागत'}
                      </div>
                      <div className="text-sm font-extrabold text-forest">{formatINR(item.estimatedProjectCost)}</div>
                    </div>
                    <div className="rounded-xl bg-offwhite p-2 border border-forest/10">
                      <div className="text-[10px] font-bold text-charcoal-muted">
                        {language === 'en' ? 'Demand' : language === 'gu' ? 'માંગ' : 'मांग'}
                      </div>
                      <div className="text-sm font-extrabold text-emerald-700">{demandLabel(item.demandIndicator, language)}</div>
                    </div>
                    <div className="rounded-xl bg-offwhite p-2 border border-forest/10">
                      <div className="text-[10px] font-bold text-charcoal-muted">
                        {language === 'en' ? 'Competition' : language === 'gu' ? 'હરીફાઈ' : 'प्रतिस्पर्धा'}
                      </div>
                      <div className="text-sm font-extrabold text-amber-800">{demandLabel(item.competitionIndicator, language)}</div>
                    </div>
                  </div>

                  <p className="text-sm text-charcoal-muted leading-relaxed">{lt(item.reason, language)}</p>

                  {/* Rich Advisory Details */}
                  {(item.localNeed || item.infrastructureNeeded || item.skillsRequired) && (
                    <div className="rounded-xl bg-offwhite p-3 border border-forest/10 space-y-1 text-xs text-charcoal">
                      {item.localNeed && (
                        <div><b>{language === 'gu' ? 'સ્થાનિક જરૂર:' : language === 'en' ? 'Local Need:' : 'स्थानीय जरूरत:'}</b> {lt(item.localNeed, language)}</div>
                      )}
                      {item.customerGroups && (
                        <div><b>{language === 'gu' ? 'ગ્રાહક વર્ગ:' : language === 'en' ? 'Customers:' : 'ग्राहक वर्ग:'}</b> {lt(item.customerGroups, language)}</div>
                      )}
                      {item.budgetSufficiency && (
                        <div><b>{language === 'gu' ? 'બજેટ સ્થિતિ:' : language === 'en' ? 'Budget Fit:' : 'बजट स्थिति:'}</b> {lt(item.budgetSufficiency, language)}</div>
                      )}
                      {item.infrastructureNeeded && (
                        <div><b>{language === 'gu' ? 'જરૂરી સુવિધા:' : language === 'en' ? 'Infrastructure:' : 'बुनियादी ढाँचा:'}</b> {lt(item.infrastructureNeeded, language)}</div>
                      )}
                      {item.skillsRequired && (
                        <div><b>{language === 'gu' ? 'કૌશલ્ય:' : language === 'en' ? 'Skills:' : 'कौशल:'}</b> {lt(item.skillsRequired, language)}</div>
                      )}
                      {item.majorLimitations && (
                        <div className="text-amber-900 flex items-start gap-1 pt-0.5">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span><b>{language === 'gu' ? 'મર્યાદા:' : language === 'en' ? 'Limitation:' : 'सीमा:'}</b> {lt(item.majorLimitations, language)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-forest">
                      ✓ {lt(item.advantages[0], language)}
                    </div>
                    <div className="font-semibold text-amber-900">
                      ⚠ {lt(item.risks[0], language)}
                    </div>
                  </div>

                  <div className="pt-3 mt-auto grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => selectBusiness(item, '/market-analysis')}
                      className="btn-secondary !py-2.5 !px-3 !text-xs sm:!text-sm"
                    >
                      {lt(UI_TEXT.nav.market, language)}
                    </button>
                    <button
                      type="button"
                      onClick={() => selectBusiness(item, '/feasibility')}
                      className="btn-primary !py-2.5 !px-3 !text-xs sm:!text-sm"
                    >
                      {lt(UI_TEXT.nav.feasibility, language)}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Side-by-side comparison */}
          {comparedItems.length >= 2 && (
            <div className="card-surface p-5 sm:p-6 border-2 border-saffron overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-extrabold text-charcoal flex items-center gap-2">
                  <Scale className="h-5 w-5 text-saffron-dark" />
                  {language === 'en' ? 'Side-by-Side Comparison' : language === 'gu' ? 'વ્યવસાય સરખામણી કોષ્ટક' : 'व्यवसाय तुलना तालिका'}
                </h3>
                <button type="button" onClick={() => setCompareIds([])} className="text-xs font-bold text-forest underline">
                  {lt(UI_TEXT.common.clear, language)}
                </button>
              </div>
              <table className="w-full text-sm text-left min-w-[540px]">
                <thead>
                  <tr className="border-b border-forest/15 text-charcoal-muted">
                    <th className="py-2 pr-4">{language === 'en' ? 'Metric' : language === 'gu' ? 'માપદંડ' : 'मापदंड'}</th>
                    {comparedItems.map((c) => (
                      <th key={c.categoryId} className="py-2 px-3 font-extrabold text-forest">
                        {lt(c.name, language)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/10">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">{language === 'en' ? 'Fit Score' : language === 'gu' ? 'યોગ્યતા સ્કોર' : 'उपयुक्तता स्कोर'}</td>
                    {comparedItems.map((c) => (
                      <td key={c.categoryId} className="py-2.5 px-3 font-extrabold">{c.fitScore}%</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">{language === 'en' ? 'Project Range' : language === 'gu' ? 'ખર્ચ મર્યાદા' : 'लागत सीमा'}</td>
                    {comparedItems.map((c) => (
                      <td key={c.categoryId} className="py-2.5 px-3">
                        {formatINR(c.investmentRange.min)} – {formatINR(c.investmentRange.max)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">{language === 'en' ? 'Demand' : language === 'gu' ? 'માંગ' : 'मांग'}</td>
                    {comparedItems.map((c) => (
                      <td key={c.categoryId} className="py-2.5 px-3">{demandLabel(c.demandIndicator, language)}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold">{language === 'en' ? 'Competition' : language === 'gu' ? 'હરીફાઈ' : 'प्रतिस्पर्धा'}</td>
                    {comparedItems.map((c) => (
                      <td key={c.categoryId} className="py-2.5 px-3">{demandLabel(c.competitionIndicator, language)}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
