import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { ArrowRight, TrendingUp, TrendingDown, AlertTriangle, RotateCcw, Box } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { FINANCIAL_GLOSSARY, formatINR, lt, UI_TEXT } from '../i18n/translations';
import { FeasibilityResult } from '../types';
import { ExplanationLevels } from '../components/ExplanationLevels';
import { SpeakButton } from '../components/VoiceControls';
import { JourneyStepper } from '../components/JourneyStepper';
import { ExplainButton } from '../components/ExplainButton';
import { BusinessSetupVisualizer } from '../components/BusinessSetupVisualizer';

export const FeasibilityPage: React.FC = () => {
  const { language, draft, updateDraft, categories, setLastHelpText } = useApp();
  const [result, setResult] = useState<FeasibilityResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3D, setShow3D] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setError(null);
        const res = await api.calculateFeasibility({
          dailyCustomers: draft.dailyCustomers,
          sellingPrice: draft.sellingPrice,
          productCost: draft.productCost,
          workingDaysPerMonth: draft.workingDaysPerMonth,
          rent: draft.rent,
          electricity: draft.electricity,
          transport: draft.transport,
          employees: draft.employees,
          otherExpenses: draft.otherExpenses,
          workingCapitalMonths: draft.workingCapitalMonths,
        });
        setResult(res);
      } catch (e: any) {
        setError(e.message || 'Calculation failed');
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [
    draft.dailyCustomers,
    draft.sellingPrice,
    draft.productCost,
    draft.workingDaysPerMonth,
    draft.rent,
    draft.electricity,
    draft.transport,
    draft.employees,
    draft.otherExpenses,
    draft.workingCapitalMonths,
  ]);

  useEffect(() => {
    setLastHelpText(
      language === 'en'
        ? 'Adjust your daily customers, selling price, and monthly expenses. See instant profit, break-even, and Conservative/Moderate/Optimistic demand charts.'
        : language === 'gu'
        ? 'રોજના ગ્રાહકો, વેચાણ ભાવ અને માસિક ખર્ચ બદલીને અંદાજિત નફો, બ્રેક-ઈવન અને 3 પરિસ્થિતિઓનો ચાર્ટ જુઓ.'
        : 'रोज़ के ग्राहक, बिक्री दाम और मासिक खर्च बदलकर अपना अनुमानित लाभ, ब्रेक-ईवन और तीन मांग स्थितियों का चार्ट देखें।'
    );
  }, [language]);

  const applyCategoryDefaults = (slug: string) => {
    const cat = categories.find((c) => c.slug === slug);
    if (!cat) return;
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
  };

  const chartData = (result?.scenarios || []).map((s) => ({
    name: lt(s.label, language),
    revenue: Math.round(s.monthlyRevenue),
    expenses: Math.round(s.monthlyTotalExpenses),
    profit: Math.round(s.monthlyOperatingProfit),
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <JourneyStepper currentStep={5} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest">
            {lt(UI_TEXT.nav.feasibility, language)}
          </h1>
          <p className="text-sm text-charcoal-muted">
            {language === 'en'
              ? 'Simulate revenue, operating expenses, break-even point & demand scenarios'
              : language === 'gu'
              ? 'તમારી આવક, ખર્ચ, બ્રેક-ઈવન અને માંગની સ્થિતિઓ તપાસો'
              : 'अपनी कमाई, खर्च, ब्रेक-ईवन और कम/सामान्य/अधिक मांग की जांच करें'}
          </p>
        </div>
        <select
          value={draft.businessType}
          onChange={(e) => applyCategoryDefaults(e.target.value)}
          className="input-friendly !w-auto"
        >
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {lt(c.name, language)}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Controls */}
        <div className="lg:col-span-5 card-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-charcoal">
              {language === 'en'
                ? 'Your Business Numbers'
                : language === 'gu'
                ? 'તમારા વ્યવસાયના આંકડા'
                : 'अपने व्यवसाय के आंकड़े'}
            </h2>
            <button
              type="button"
              onClick={() => applyCategoryDefaults(draft.businessType)}
              className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {lt(UI_TEXT.common.reset, language)}
            </button>
          </div>

          {[
            { key: 'dailyCustomers', hi: 'रोज़ के अनुमानित ग्राहक', gu: 'રોજના અંદાજિત ગ્રાહકો', en: 'Expected daily customers', min: 1, max: 300, step: 1 },
            { key: 'sellingPrice', hi: 'औसत बिक्री मूल्य (₹)', gu: 'સરેરાશ વેચાણ કિંમત (₹)', en: 'Avg selling price (₹)', min: 5, max: 2000, step: 5 },
            { key: 'productCost', hi: 'सामान की लागत प्रति बिक्री (₹)', gu: 'માલની કિંમત પ્રતિ વેચાણ (₹)', en: 'Product cost per sale (₹)', min: 0, max: 2000, step: 5 },
            { key: 'rent', hi: 'मासिक किराया (₹)', gu: 'માસિક ભાડું (₹)', en: 'Monthly rent (₹)', min: 0, max: 50000, step: 500 },
            { key: 'electricity', hi: 'बिजली बिल (₹)', gu: 'વીજળી બિલ (₹)', en: 'Electricity (₹/mo)', min: 0, max: 30000, step: 200 },
            { key: 'transport', hi: 'आवागमन / ढुलाई (₹)', gu: 'ટ્રાન્સપોર્ટ (₹)', en: 'Transport (₹/mo)', min: 0, max: 30000, step: 200 },
            { key: 'employees', hi: 'कर्मचारी वेतन (₹)', gu: 'કર્મચારી પગાર (₹)', en: 'Employees / Wages (₹/mo)', min: 0, max: 80000, step: 500 },
            { key: 'otherExpenses', hi: 'अन्य खर्च (₹)', gu: 'અન્ય ખર્ચ (₹)', en: 'Other expenses (₹/mo)', min: 0, max: 30000, step: 200 },
          ].map((f) => (
            <div key={f.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-charcoal">
                <span>{lt(f, language)}</span>
                <span className="text-forest">
                  {f.key === 'dailyCustomers' ? (draft as any)[f.key] : formatINR((draft as any)[f.key])}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={(draft as any)[f.key]}
                  onChange={(e) => updateDraft({ [f.key]: Number(e.target.value) })}
                  className="apna-slider flex-1"
                />
                <input
                  type="number"
                  min={0}
                  value={(draft as any)[f.key]}
                  onChange={(e) => updateDraft({ [f.key]: Number(e.target.value) || 0 })}
                  className="w-24 rounded-xl border border-forest/20 bg-offwhite px-2.5 py-1.5 text-sm font-bold text-right"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Visual Results */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              {/* Big Result Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="card-surface p-4 text-center">
                  <div className="text-[11px] font-bold text-charcoal-muted">
                    {language === 'en' ? 'Daily Revenue' : language === 'gu' ? 'રોજનું વેચાણ' : 'दैनिक बिक्री'}
                  </div>
                  <div className="text-xl font-extrabold text-charcoal mt-1">{formatINR(result.normal.dailyRevenue)}</div>
                </div>
                <div className="card-surface p-4 text-center">
                  <div className="text-[11px] font-bold text-charcoal-muted">
                    {language === 'en' ? 'Monthly Revenue' : language === 'gu' ? 'માસિક વેચાણ' : 'मासिक बिक्री'}
                  </div>
                  <div className="text-xl font-extrabold text-forest mt-1">{formatINR(result.normal.monthlyRevenue)}</div>
                </div>
                <div className="card-surface p-4 text-center">
                  <div className="text-[11px] font-bold text-charcoal-muted">
                    {language === 'en' ? 'Monthly Opex' : language === 'gu' ? 'માસિક ખર્ચ' : 'मासिक खर्च'}
                  </div>
                  <div className="text-xl font-extrabold text-amber-800 mt-1">{formatINR(result.normal.monthlyTotalExpenses)}</div>
                </div>
                <div className={`rounded-3xl p-4 text-center border-2 ${result.normal.isProfitable ? 'bg-forest-tint border-forest/30' : 'bg-rose-50 border-rose-300'}`}>
                  <div className="text-[11px] font-bold text-charcoal flex items-center justify-center gap-1">
                    {result.normal.isProfitable ? <TrendingUp className="h-3.5 w-3.5 text-forest" /> : <TrendingDown className="h-3.5 w-3.5 text-rose-700" />}
                    {language === 'en' ? 'Est. Profit/Loss' : language === 'gu' ? 'અંદાજિત નફો/ખોટ' : 'अनुमानित लाभ/हानि'}
                  </div>
                  <div className={`text-xl font-extrabold mt-1 ${result.normal.isProfitable ? 'text-forest' : 'text-rose-700'}`}>
                    {formatINR(result.normal.monthlyOperatingProfit)}
                  </div>
                </div>
              </div>

              {/* Break-even + Working Capital */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="card-surface p-5 border border-forest/15">
                  <div className="text-xs font-bold uppercase text-forest/80 flex items-center justify-between gap-2">
                    <span>{lt(FINANCIAL_GLOSSARY.breakEven.term, language)}</span>
                    <ExplainButton concept="breakEven" compact />
                  </div>
                  <div className="text-3xl font-extrabold text-charcoal mt-1">
                    {result.breakEvenCustomersPerDay !== null
                      ? `${result.breakEvenCustomersPerDay} ${language === 'en' ? 'cust/day' : language === 'gu' ? 'ગ્રાહક/દિવસ' : 'ग्राहक/दिन'}`
                      : '—'}
                  </div>
                  <div className="text-xs text-charcoal-muted mt-1">
                    {lt(FINANCIAL_GLOSSARY.breakEven.meaning, language)}
                  </div>
                </div>

                <div className="card-surface p-5 border border-saffron/40 bg-saffron-light/30">
                  <div className="text-xs font-bold uppercase text-amber-900 flex items-center justify-between gap-2">
                    <span>
                      {lt(FINANCIAL_GLOSSARY.workingCapital.term, language)} ({result.assumptions.workingCapitalMonths}{' '}
                      {language === 'en' ? 'mo' : language === 'gu' ? 'મહિના' : 'माह'})
                    </span>
                    <ExplainButton concept="workingCapital" compact />
                  </div>
                  <div className="text-3xl font-extrabold text-amber-950 mt-1">
                    {formatINR(result.recommendedWorkingCapital)}
                  </div>
                  <div className="text-xs text-amber-900/80 mt-1">
                    {lt(FINANCIAL_GLOSSARY.workingCapital.meaning, language)}
                  </div>
                </div>
              </div>

              {/* 3 Explanation Levels */}
              <ExplanationLevels
                level1={result.explanations.level1Simple}
                level2={result.explanations.level2How}
                level3={result.explanations.level3Details}
              />

              {/* Scenario Comparison Chart */}
              <div className="card-surface p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-charcoal">
                    {language === 'en'
                      ? 'Conservative / Moderate / Optimistic Scenarios'
                      : language === 'gu'
                      ? 'ઓછી / સામાન્ય / સારી માંગ સરખામણી (માસિક)'
                      : 'मांग तुलना: कम / सामान्य / अधिक (मासिक)'}
                  </h3>
                  <SpeakButton text={lt(result.explanations.level1Simple, language)} compact />
                </div>

                <div className="h-60 sm:h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5F2E9" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#26332B' }} />
                      <YAxis tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val: any) => formatINR(Number(val))} />
                      <Bar dataKey="revenue" name={language === 'en' ? 'Revenue' : language === 'gu' ? 'વેચાણ' : 'बिक्री'} fill="#176B45" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="expenses" name={language === 'en' ? 'Expenses' : language === 'gu' ? 'ખર્ચ' : 'खर्च'} fill="#F4A340" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="profit" name={language === 'en' ? 'Profit/Loss' : language === 'gu' ? 'નફો/ખોટ' : 'मुनाफा/घाटा'} radius={[8, 8, 0, 0]}>
                        {chartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.profit >= 0 ? '#1E8556' : '#E11D48'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-xl bg-amber-50 border border-saffron/40 p-3 text-xs text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {language === 'en'
                      ? `Assumptions: ${result.assumptions.workingDaysPerMonth} operating days/month. Estimated revenue and profit are NOT guaranteed income.`
                      : language === 'gu'
                      ? `ધારણા: મહિનામાં ${result.assumptions.workingDaysPerMonth} કામકાજના દિવસો. અંદાજિત આવક કે નફો ગેરંટીકૃત નથી.`
                      : `मान्यता: प्रति माह ${result.assumptions.workingDaysPerMonth} कार्यदिवस। अनुमानित बिक्री या लाभ कोई गारंटीकृत आय नहीं है।`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setShow3D((v) => !v)}
                    className="btn-secondary !py-2.5 !px-4 !text-sm"
                  >
                    <Box className="h-4 w-4" />
                    {show3D
                      ? language === 'gu' ? '3D સેટઅપ બંધ કરો' : language === 'en' ? 'Hide 3D Setup' : '3D सेटअप छुपाएं'
                      : language === 'gu' ? '3D દુકાન સેટઅપ જુઓ' : language === 'en' ? 'Open 3D Setup Visualizer' : '3D दुकान सेटअप देखें'}
                  </button>
                  <Link to="/loan-assistant" className="btn-primary !py-2.5 !px-5 !text-sm">
                    {lt(UI_TEXT.nav.loans, language)} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Optional Lazy-Shown Interactive 3D Business Setup Visualizer */}
      {show3D && (
        <BusinessSetupVisualizer
          defaultScene={draft.businessType || 'grocery'}
        />
      )}
    </div>
  );
};
