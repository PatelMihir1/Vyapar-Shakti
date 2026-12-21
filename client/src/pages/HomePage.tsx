import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  Calculator,
  Landmark,
  FileText,
  ArrowRight,
  ShieldCheck,
  Volume2,
  MapPin,
  BarChart3,
  CheckCircle2,
  Sparkles,
  Languages,
  MessageCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, lt, UI_TEXT } from '../i18n/translations';
import { MicButton, SpeakButton } from '../components/VoiceControls';

export const HomePage: React.FC = () => {
  const { language, categories, updateDraft, setLastHelpText } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    setLastHelpText(
      language === 'en'
        ? 'Welcome to Vyapar Shakti! Tap "Find My Business" to start one simple question at a time, or press the Speak button to talk.'
        : language === 'gu'
        ? 'વ્યાપાર શક્તિમાં આપનું સ્વાગત છે! "મારો વ્યવસાય શોધો" બટન દબાવો અથવા માઈક બટન દબાવીને બોલો.'
        : 'व्यापार शक्ति में आपका स्वागत है! शुरू करने के लिए "मेरा व्यवसाय खोजें" दबाएं या माइक बटन दबाकर बोलकर बताएं।'
    );
  }, [language, setLastHelpText]);

  const quickIcons = [Compass, Calculator, Landmark, FileText];
  const quickColors = [
    'bg-forest-tint text-forest border-forest/20',
    'bg-saffron-light text-amber-900 border-saffron/40',
    'bg-emerald-50 text-emerald-900 border-emerald-200',
    'bg-amber-50 text-charcoal border-amber-200',
  ];

  const handleHeroVoice = (transcript: string) => {
    navigate(`/assistant?q=${encodeURIComponent(transcript)}`);
  };

  return (
    <div className="space-y-12 sm:space-y-16 pb-8">
      {/* SIGNATURE 2.5D/3D HERO SECTION — tuned for Android 360px above-the-fold */}
      <section className="relative overflow-hidden bg-gradient-to-b from-cream via-cream to-forest-tint/55 pt-4 sm:pt-10 pb-7 sm:pb-14 border-b border-forest/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
            {/* Left Clear Readable Content */}
            <div className="lg:col-span-6 space-y-5 relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full bg-forest-tint border border-forest/20 px-4 py-1.5 text-xs sm:text-sm font-bold text-forest">
                <Sparkles className="h-4 w-4 text-saffron-dark" />
                <span>{lt(UI_TEXT.hero.badge, language)}</span>
              </div>

              <h1 className="text-[1.75rem] sm:text-4xl lg:text-5xl font-extrabold text-charcoal leading-[1.22] tracking-tight">
                {language === 'gu'
                  ? 'તમારા ગામ માટે યોગ્ય વ્યવસાય શોધો.'
                  : language === 'en'
                  ? 'Find the right business for your village.'
                  : 'अपने गाँव के लिए सही व्यवसाय खोजें।'}
              </h1>

              <p className="text-base sm:text-lg text-charcoal-muted leading-relaxed max-w-xl">
                {lt(UI_TEXT.hero.subtitle, language)}
              </p>

              {/* 3 Clear Primary Actions */}
              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <Link to="/find-business" className="btn-primary text-base sm:text-lg px-6 py-3.5 shadow-lift">
                  <Compass className="h-5 w-5" />
                  {language === 'gu'
                    ? 'યોગ્ય વ્યવસાય શોધો'
                    : language === 'en'
                    ? 'Find a Suitable Business'
                    : 'सही व्यवसाय खोजें'}
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link to="/loan-assistant" className="btn-secondary text-base px-5 py-3">
                  <Landmark className="h-5 w-5" />
                  {language === 'gu'
                    ? 'લોન અને નાણાં સમજો'
                    : language === 'en'
                    ? 'Understand Loans & Finance'
                    : 'लोन और वित्त समझें'}
                </Link>

                <Link to="/assistant" className="btn-saffron text-base px-5 py-3">
                  <MessageCircle className="h-5 w-5" />
                  {language === 'gu'
                    ? 'AI સલાહકારને પૂછો'
                    : language === 'en'
                    ? 'Ask AI Business Advisor'
                    : 'AI सलाहकार से पूछें'}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MicButton
                  onResult={handleHeroVoice}
                  label={lt(UI_TEXT.hero.ctaVoice, language)}
                  size="lg"
                />
                <SpeakButton
                  text={`${lt(UI_TEXT.hero.title, language)} ${lt(UI_TEXT.hero.subtitle, language)}`}
                  label={lt(UI_TEXT.common.listen, language)}
                />
              </div>

              <div className="pt-1 text-xs font-medium text-charcoal-muted flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-forest shrink-0" />
                <span>{lt(UI_TEXT.common.disclaimerShort, language)}</span>
              </div>
            </div>

            {/* Right Signature Isometric 3D Indian Village Marketplace */}
            <div className="lg:col-span-6 relative">
              <div className="relative rounded-[2rem] p-2 sm:p-3 bg-gradient-to-br from-white/90 via-cream to-forest-tint/70 shadow-lift border-2 border-white">
                <img
                  src="/images/hero-marketplace.jpg"
                  alt="Isometric 3D Indian Rural Village Marketplace - Vyapar Shakti"
                  className="w-full h-auto aspect-[16/10] object-cover rounded-[1.25rem] sm:rounded-[1.5rem] transition-transform duration-700 hover:scale-[1.015]"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  width="960"
                  height="540"
                />

                {/* Subtle Floating Info Card 1 */}
                <Link
                  to="/loan-assistant"
                  className="hidden sm:flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-lift border border-forest/15 absolute -bottom-4 left-4 animate-float-slow hover:scale-105 transition-transform"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest text-cream font-extrabold text-sm">
                    ₹
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-forest">{lt(UI_TEXT.hero.floating1Title, language)}</div>
                    <div className="text-[11px] font-medium text-charcoal-muted">{lt(UI_TEXT.hero.floating1Sub, language)}</div>
                  </div>
                </Link>

                {/* Subtle Floating Info Card 2 */}
                <Link
                  to="/market-analysis"
                  className="hidden sm:flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md px-4 py-2.5 shadow-lift border border-saffron/40 absolute top-4 right-4 animate-float-delayed hover:scale-105 transition-transform"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-saffron text-charcoal">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-charcoal">{lt(UI_TEXT.hero.floating2Title, language)}</div>
                    <div className="text-[11px] font-medium text-charcoal-muted">{lt(UI_TEXT.hero.floating2Sub, language)}</div>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK-START 4 ILLUSTRATED CARDS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-charcoal">
            {lt(UI_TEXT.quickStart.heading, language)}
          </h2>
          <SpeakButton text={lt(UI_TEXT.quickStart.heading, language)} compact />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {UI_TEXT.quickStart.cards.map((card, i) => {
            const Icon = quickIcons[i];
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group card-surface p-5 sm:p-6 flex flex-col justify-between gap-4 border-2 border-transparent hover:border-forest/30 hover:shadow-lift hover:-translate-y-1 transition-all"
              >
                <div className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl border ${quickColors[i]} group-hover:scale-110 transition-transform`}>
                  <Icon className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-charcoal leading-snug">
                    {lt(card.title, language)}
                  </h3>
                  <p className="mt-1.5 text-sm text-charcoal-muted leading-relaxed">
                    {lt(card.desc, language)}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-sm font-bold text-forest group-hover:translate-x-1 transition-transform">
                  {lt(UI_TEXT.common.next, language)}
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* POPULAR BUSINESS CATEGORIES WITH REALISTIC PHOTOS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-charcoal">
              {lt(UI_TEXT.categories.heading, language)}
            </h2>
            <p className="mt-1 text-sm sm:text-base text-charcoal-muted">
              {lt(UI_TEXT.categories.sub, language)}
            </p>
          </div>
          <Link to="/find-business" className="btn-secondary !py-2.5 !px-4 !text-sm">
            {lt(UI_TEXT.hero.ctaPrimary, language)}
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                updateDraft({
                  businessType: cat.slug,
                  selectedBusinessTitle: lt(cat.name, language),
                  dailyCustomers: cat.defaultDailyCustomers,
                  sellingPrice: cat.defaultSellingPrice,
                  productCost: cat.defaultUnitCost,
                  rent: cat.defaultMonthlyFixed.rent,
                  electricity: cat.defaultMonthlyFixed.electricity,
                  transport: cat.defaultMonthlyFixed.transport,
                  employees: cat.defaultMonthlyFixed.employees,
                  otherExpenses: cat.defaultMonthlyFixed.other,
                });
                navigate('/feasibility');
              }}
              className="group text-left card-surface overflow-hidden hover:shadow-lift active:scale-[0.98] transition-all border border-forest/10"
            >
              <div className="relative h-28 sm:h-44 w-full overflow-hidden bg-forest-tint">
                <img
                  src={cat.imagePath}
                  alt={lt(cat.name, language)}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-charcoal/70 to-transparent" />
                <span className="absolute bottom-2.5 left-3 rounded-full bg-cream/95 px-2.5 py-0.5 text-[11px] font-bold text-forest">
                  {formatINR(cat.minInvestment)} – {formatINR(cat.maxInvestment)}
                </span>
              </div>
              <div className="p-4">
                <h3 className="text-base font-extrabold text-charcoal group-hover:text-forest transition-colors">
                  {lt(cat.name, language)}
                </h3>
                <p className="mt-1 text-xs text-charcoal-muted line-clamp-2 leading-relaxed">
                  {lt(cat.description, language)}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs font-bold">
                  <span className="badge-verified">
                    {cat.demandLevel === 'HIGH'
                      ? language === 'en'
                        ? 'High Demand'
                        : language === 'gu'
                        ? 'વધુ માંગ'
                        : 'अधिक मांग'
                      : language === 'en'
                      ? 'Medium Demand'
                      : language === 'gu'
                      ? 'મધ્યમ માંગ'
                      : 'मध्यम मांग'}
                  </span>
                  <span className="text-forest inline-flex items-center gap-0.5">
                    {language === 'en' ? 'Check' : language === 'gu' ? 'તપાસો' : 'जाँचें'} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-[2rem] bg-forest-tint/70 border border-forest/15 p-6 sm:p-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-forest text-center mb-8">
            {lt(UI_TEXT.howItWorks.heading, language)}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {UI_TEXT.howItWorks.steps.map((step) => (
              <div key={step.num} className="rounded-3xl bg-white p-5 shadow-sm border border-forest/10 text-center flex flex-col items-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-saffron text-charcoal font-extrabold text-xl shadow-sm">
                  {step.num}
                </div>
                <h3 className="mt-4 text-base font-extrabold text-charcoal">
                  {lt(step.title, language)}
                </h3>
                <p className="mt-1.5 text-sm text-charcoal-muted leading-relaxed">
                  {lt(step.desc, language)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TRUST & ACCESSIBILITY SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="card-surface p-6 sm:p-10 border-2 border-forest/10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-saffron-light px-3.5 py-1 text-xs font-extrabold text-amber-900">
                <ShieldCheck className="h-4 w-4" />
                <span>{language === 'en' ? 'Transparent & Independent' : language === 'gu' ? 'પારદર્શક અને સ્વતંત્ર' : 'पारदर्शी और स्वतंत्र'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-charcoal">
                {lt(UI_TEXT.trust.heading, language)}
              </h2>
              <p className="text-sm sm:text-base text-charcoal-muted leading-relaxed">
                {lt(UI_TEXT.common.disclaimerShort, language)}
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link to="/assistant" className="btn-primary !py-2.5 !px-5 !text-sm">
                  <Volume2 className="h-4 w-4" />
                  {lt(UI_TEXT.nav.assistant, language)}
                </Link>
                <Link to="/loan-assistant" className="btn-secondary !py-2.5 !px-5 !text-sm">
                  <BarChart3 className="h-4 w-4" />
                  {lt(UI_TEXT.nav.loans, language)}
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {UI_TEXT.trust.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 rounded-2xl bg-offwhite p-4 border border-forest/10"
                >
                  {idx === 0 ? (
                    <Languages className="h-5 w-5 text-forest shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-forest shrink-0 mt-0.5" />
                  )}
                  <span className="text-sm font-bold text-charcoal">{lt(item, language)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
