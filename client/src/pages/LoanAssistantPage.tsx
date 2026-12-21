import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { AlertTriangle, Landmark, ArrowRight, ShieldCheck, CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { FINANCIAL_GLOSSARY, formatINR, lt, UI_TEXT } from '../i18n/translations';
import { LoanCalcResult } from '../types';
import { ExplanationLevels } from '../components/ExplanationLevels';
import { MicButton, SpeakButton } from '../components/VoiceControls';
import { JourneyStepper } from '../components/JourneyStepper';
import { ExplainButton } from '../components/ExplainButton';

const parseSpokenINR = (spoken: string): number | null => {
  const clean = spoken.toLowerCase().replace(/,/g, '');
  const m = clean.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|लाख|લાખ|hazar|हजार|हज़ार|હજાર|k)?/i);
  if (!m) return null;
  const num = parseFloat(m[1]);
  const unit = (m[2] || '').toLowerCase();
  if (['lakh', 'lac', 'लाख', 'લાખ'].includes(unit)) return Math.round(num * 100000);
  if (['hazar', 'हजार', 'हज़ार', 'હજાર', 'k'].includes(unit)) return Math.round(num * 1000);
  return Math.round(num);
};

export const LoanAssistantPage: React.FC = () => {
  const { language, draft, updateDraft, setLastHelpText } = useApp();
  const [preferredScheme, setPreferredScheme] = useState<'AUTO' | 'MICRO_FINANCE' | 'TERM_LOAN'>('AUTO');
  const [result, setResult] = useState<LoanCalcResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setError(null);
        const res = await api.calculateLoan({
          availableMargin: draft.availableMargin,
          preferredScheme,
          moratoriumInterestMode: draft.moratoriumInterestMode,
        });
        setResult(res);
      } catch (e: any) {
        setError(e.message || 'Could not calculate loan details.');
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [draft.availableMargin, preferredScheme, draft.moratoriumInterestMode]);

  useEffect(() => {
    setLastHelpText(
      language === 'en'
        ? 'Enter your own money (margin). Under the 90:10 rule, Micro Finance applies up to ₹1.40 lakh (6.5%, 3 yrs, max ₹1.25L loan) and Term Loan applies from ₹1.40L to ₹50L (8%, 7 yrs, max ₹45L loan).'
        : language === 'gu'
        ? 'તમારું પોતાનું યોગદાન (માર્જિન) દાખલ કરો. 90:10 નિયમથી ₹1.40 લાખ સુધી માઈક્રો ફાઈનાન્સ (6.5%, 3 વર્ષ, મહત્તમ લોન ₹1.25 લાખ) અને ₹1.40 લાખથી ₹50 લાખ સુધી ટર્મ લોન (8%, 7 વર્ષ, મહત્તમ લોન ₹45 લાખ) લાગુ પડે છે.'
        : 'अपना योगदान (मार्जिन) दर्ज करें। 90:10 नियम से ₹1.40 लाख तक माइक्रो फाइनेंस (6.5%, 3 साल, अधिकतम लोन ₹1.25 लाख) और ₹1.40 लाख से ₹50 लाख तक टर्म लोन (8%, 7 साल, अधिकतम लोन ₹45 लाख) लागू होता है।'
    );
  }, [language]);

  const pieData = result
    ? [
        { name: language === 'en' ? 'Your Margin (10%)' : 'आपका योगदान', value: result.effectiveMargin, color: '#F4A340' },
        { name: language === 'en' ? 'Potential Loan (90%)' : 'संभावित लोन', value: result.potentialLoan, color: '#176B45' },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <JourneyStepper currentStep={6} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest flex items-center gap-2">
            <Landmark className="h-7 w-7" />
            {lt(UI_TEXT.nav.loans, language)}
          </h1>
          <p className="text-sm text-charcoal-muted">
            {language === 'en'
              ? 'Exact 90:10 rule calculator with Micro Finance & Term Loan boundary checks'
              : language === 'gu'
              ? '90:10 નિયમ, માઈક્રો ફાઈનાન્સ અને ટર્મ લોન સીમા તપાસ કેલ્ક્યુલેટર'
              : '90:10 मॉडल, माइक्रो फाइनेंस और टर्म लोन के सटीक नियम और सीमा जाँच'}
          </p>
        </div>
        <span className="badge-verified">
          <ShieldCheck className="h-3.5 w-3.5" />
          Concessional Scheme Rules
        </span>
      </div>

      {/* Input Card */}
      <div className="card-surface p-5 sm:p-7 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-3">
            <label className="block text-base font-extrabold text-charcoal">
              {language === 'en'
                ? 'How much of your own money (Margin) can you put in?'
                : language === 'gu'
                ? 'તમે તમારા પોતાના કેટલા પૈસા (માર્જિન) લગાવી શકો છો?'
                : 'आपके पास अपना योगदान (मार्जिन) कितना है?'}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="number"
                min={0}
                step={1000}
                value={draft.availableMargin}
                onChange={(e) => updateDraft({ availableMargin: Math.max(0, Number(e.target.value) || 0) })}
                className="input-friendly text-2xl font-extrabold text-forest flex-1"
              />
              <MicButton
                onResult={(spoken) => {
                  const n = parseSpokenINR(spoken);
                  if (n !== null) updateDraft({ availableMargin: n });
                }}
                label={lt(UI_TEXT.common.speak, language)}
              />
            </div>
            <input
              type="range"
              min={0}
              max={600000}
              step={1000}
              value={Math.min(600000, draft.availableMargin)}
              onChange={(e) => updateDraft({ availableMargin: Number(e.target.value) })}
              className="apna-slider w-full"
            />
            <div className="flex flex-wrap gap-2">
              {[5000, 10000, 14000, 25000, 50000, 100000, 250000, 500000, 600000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => updateDraft({ availableMargin: v })}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold border transition-colors ${
                    draft.availableMargin === v
                      ? 'bg-forest text-cream border-forest'
                      : 'bg-offwhite text-charcoal border-forest/15 hover:bg-forest-tint'
                  }`}
                >
                  {formatINR(v)}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3 rounded-2xl bg-offwhite p-4 border border-forest/10">
            <div className="text-xs font-bold uppercase text-charcoal-muted">
              {language === 'en' ? 'Scheme Selection' : language === 'gu' ? 'યોજના પસંદગી' : 'योजना चयन'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'AUTO' as const, label: language === 'en' ? 'Auto' : language === 'gu' ? 'ઓટો' : 'ऑटो' },
                { id: 'MICRO_FINANCE' as const, label: language === 'en' ? 'Micro' : language === 'gu' ? 'માઈક્રો' : 'माइक्रो' },
                { id: 'TERM_LOAN' as const, label: language === 'en' ? 'Term Loan' : language === 'gu' ? 'ટર્મ લોન' : 'टर्म लोन' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPreferredScheme(s.id)}
                  className={`rounded-xl py-2.5 text-xs font-extrabold border-2 transition-colors ${
                    preferredScheme === s.id
                      ? 'bg-forest text-cream border-forest'
                      : 'bg-white text-charcoal border-forest/15 hover:bg-forest-tint'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-charcoal-muted leading-relaxed">
              • <b>Micro:</b> ≤ ₹1.40L project, max ₹1.25L loan, 6.5%, 3 yrs, 3 mo moratorium<br />
              • <b>Term Loan:</b> ₹1.40L–₹50L project, max ₹45L loan, 8%, 7 yrs, 6 mo moratorium
            </div>
          </div>
        </div>
      </div>

      {error && <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</div>}

      {result && (
        <div className="space-y-6">
          {/* Smart Scheme Flow Visualizer: Own Capital -> Total Project Cost -> Potential Loan -> Quarterly Repayment */}
          <div className="card-surface p-4 sm:p-5 bg-gradient-to-r from-saffron-light/40 via-white to-forest-tint/50 border-2 border-forest/15">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[
                {
                  step: '1',
                  label: language === 'gu' ? 'પોતાની મૂડી (10%)' : language === 'en' ? 'Own Capital (10%)' : 'अपनी पूंजी (10%)',
                  val: formatINR(result.effectiveMargin),
                  color: 'bg-saffron-light text-amber-950 border-saffron/40',
                },
                {
                  step: '2',
                  label: language === 'gu' ? 'કુલ પ્રોજેક્ટ ખર્ચ' : language === 'en' ? 'Total Project Cost' : 'कुल परियोजना लागत',
                  val: formatINR(result.projectCost),
                  color: 'bg-white text-forest border-forest/20',
                },
                {
                  step: '3',
                  label: language === 'gu' ? 'સંભવિત લોન (90%)' : language === 'en' ? 'Potential Loan (90%)' : 'संभावित लोन (90%)',
                  val: formatINR(result.potentialLoan),
                  color: 'bg-forest text-cream border-forest',
                },
                {
                  step: '4',
                  label: language === 'gu' ? 'ત્રિમાસિક હપ્તો' : language === 'en' ? 'Quarterly Repayment' : 'तिमाही किस्त',
                  val: formatINR(result.quarterlyInstallment),
                  color: 'bg-forest-tint text-forest border-forest/25',
                },
              ].map((b) => (
                <div key={b.step} className={`rounded-2xl border p-3 ${b.color}`}>
                  <div className="text-[11px] font-bold opacity-85">{b.step}. {b.label}</div>
                  <div className="text-lg sm:text-xl font-extrabold mt-0.5">{b.val}</div>
                </div>
              ))}
            </div>
            {result.schemeSelectionReason && (
              <div className="mt-3 text-xs sm:text-sm font-semibold text-forest bg-white/90 rounded-xl px-3 py-2 border border-forest/15">
                {lt(result.schemeSelectionReason, language)}
              </div>
            )}
          </div>

          {/* Boundary Condition Alerts */}
          {result.boundaryNotes.map((note) => (
            <div key={note.code} className="rounded-2xl bg-amber-50 border-2 border-saffron p-4 flex items-start gap-3">
              <Info className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
              <div className="flex-1 text-sm font-semibold text-amber-950">{lt(note, language)}</div>
              <SpeakButton text={lt(note, language)} compact />
            </div>
          ))}

          {/* Big Financial Numbers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-3xl bg-saffron-light border-2 border-saffron/40 p-6 text-center">
              <div className="text-xs font-extrabold uppercase text-amber-900 flex items-center justify-center gap-1.5">
                <span>{lt(FINANCIAL_GLOSSARY.marginMoney.term, language)}</span>
                <ExplainButton concept="marginMoney" compact />
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-charcoal mt-1">
                {formatINR(result.effectiveMargin)}
              </div>
              <div className="text-[11px] font-semibold text-amber-900/90 mt-1">
                {result.marginPctActual}% • {lt(FINANCIAL_GLOSSARY.marginMoney.meaning, language)}
              </div>
            </div>

            <div className="rounded-3xl bg-white border-2 border-forest/20 p-6 text-center shadow-card">
              <div className="text-xs font-extrabold uppercase text-forest flex items-center justify-center gap-1.5">
                <span>{lt(FINANCIAL_GLOSSARY.projectCost.term, language)}</span>
                <ExplainButton concept="projectCost" compact />
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-forest mt-1">
                {formatINR(result.projectCost)}
              </div>
              <div className="text-xs font-bold text-charcoal-muted mt-1">{lt(result.scheme.name, language)}</div>
            </div>

            <div className="rounded-3xl bg-forest text-cream p-6 text-center shadow-lift">
              <div className="text-xs font-extrabold uppercase text-saffron-light">
                {language === 'en' ? 'Indicative Loan Amount' : language === 'gu' ? 'સંભવિત લોન રકમ' : 'संभावित लोन राशि'}
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-white mt-1">
                {formatINR(result.potentialLoan)}
              </div>
              <div className="text-xs font-bold text-forest-tint mt-1">
                {result.fundingPctActual}% • {result.scheme.annualInterestRate}% • {result.scheme.tenureYears}{' '}
                {language === 'en' ? 'yrs' : language === 'gu' ? 'વર્ષ' : 'वर्ष'}
              </div>
            </div>
          </div>

          {/* Visual 90:10 Bar & Pie Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 card-surface p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-charcoal">
                {language === 'en' ? 'Visual 90:10 Funding Breakdown' : '90:10 फंडिंग का सरल चित्र'}
              </h2>
              <div className="h-10 w-full rounded-2xl overflow-hidden flex shadow-inner">
                <div
                  className="bg-saffron flex items-center justify-center text-xs font-extrabold text-charcoal transition-all"
                  style={{ width: `${Math.max(8, result.marginPctActual)}%` }}
                >
                  {result.marginPctActual}%
                </div>
                <div
                  className="bg-forest flex items-center justify-center text-xs font-extrabold text-cream transition-all"
                  style={{ width: `${Math.max(10, result.fundingPctActual)}%` }}
                >
                  {result.fundingPctActual}% {language === 'en' ? 'Loan' : 'लोन'}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-center">
                <div className="rounded-2xl bg-offwhite p-3">
                  <div className="text-[11px] font-bold text-charcoal-muted">
                    {language === 'en' ? 'Interest Rate' : language === 'gu' ? 'વ્યાજ દર' : 'ब्याज दर'}
                  </div>
                  <div className="text-lg font-extrabold text-forest">{result.scheme.annualInterestRate}%</div>
                </div>
                <div className="rounded-2xl bg-offwhite p-3">
                  <div className="text-[11px] font-bold text-charcoal-muted">
                    {language === 'en' ? 'Tenure' : language === 'gu' ? 'મુદત' : 'अवधि'}
                  </div>
                  <div className="text-lg font-extrabold text-charcoal">{result.scheme.tenureYears} yr</div>
                </div>
                <div className="rounded-2xl bg-offwhite p-3">
                  <div className="text-[11px] font-bold text-charcoal-muted flex items-center justify-center gap-1">
                    <span>{language === 'en' ? 'Moratorium' : language === 'gu' ? 'મોરેટોરિયમ' : 'मोरेटोरियम'}</span>
                    <ExplainButton concept="moratorium" compact />
                  </div>
                  <div className="text-lg font-extrabold text-amber-800">{result.scheme.moratoriumMonths} mo</div>
                </div>
                <div className="rounded-2xl bg-forest-tint p-3">
                  <div className="text-[11px] font-bold text-forest flex items-center justify-center gap-1">
                    <span>{language === 'en' ? 'Quarterly EMI' : language === 'gu' ? 'ત્રિમાસિક હપ્તો' : 'तिमाही किस्त'}</span>
                    <ExplainButton concept="quarterlyEmi" compact />
                  </div>
                  <div className="text-lg font-extrabold text-forest">{formatINR(result.quarterlyInstallment)}</div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                {(result.scheme.eligibilityPoints[language] || []).map((pt, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-charcoal">
                    <CheckCircle2 className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-6 flex flex-col items-center justify-center">
              <h3 className="text-base font-extrabold text-charcoal mb-2">
                {language === 'en' ? 'Contribution vs Loan' : 'योगदान बनाम लोन'}
              </h3>
              <div className="h-48 sm:h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                      {pieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => formatINR(Number(val))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-4 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-saffron" />
                  {language === 'en' ? 'Margin' : language === 'gu' ? 'યોગદાન' : 'योगदान'}: {formatINR(result.effectiveMargin)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full bg-forest" />
                  {language === 'en' ? 'Loan' : language === 'gu' ? 'લોન' : 'लोन'}: {formatINR(result.potentialLoan)}
                </span>
              </div>
            </div>
          </div>

          {/* Boundary Comparison Card when at exact ₹1.40L */}
          {result.alternativeSchemeComparison && (
            <div className="card-surface p-5 border-2 border-forest/25 bg-forest-tint/30">
              <h3 className="text-base font-extrabold text-forest mb-2">
                {language === 'en'
                  ? 'Alternative Scheme at ₹1.40 Lakh Boundary'
                  : language === 'gu'
                  ? '₹1.40 લાખની સીમા પર બીજો વિકલ્પ'
                  : '₹1.40 लाख सीमा पर दूसरा विकल्प'}
              </h3>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-bold">{lt(result.alternativeSchemeComparison.name, language)}</span> — Loan{' '}
                  <b>{formatINR(result.alternativeSchemeComparison.loanAmount)}</b> |{' '}
                  {result.alternativeSchemeComparison.annualInterestRate}% p.a. |{' '}
                  {result.alternativeSchemeComparison.tenureYears} yrs | Est. Quarterly EMI{' '}
                  <b>{formatINR(result.alternativeSchemeComparison.estimatedQuarterlyInstallment)}</b>
                </div>
                <button
                  type="button"
                  onClick={() => setPreferredScheme(result.alternativeSchemeComparison!.code)}
                  className="btn-secondary !py-2 !px-4 !text-xs"
                >
                  {language === 'en' ? 'Switch' : language === 'gu' ? 'આ પસંદ કરો' : 'यह चुनें'}
                </button>
              </div>
            </div>
          )}

          {/* 3-Level Explanation */}
          <ExplanationLevels
            level1={result.explanations.level1Simple}
            level2={result.explanations.level2How}
            level3={result.explanations.level3Details}
          />

          {/* SCA / CA Application Guidance */}
          <div className="rounded-2xl bg-offwhite border border-forest/15 p-4 text-xs sm:text-sm space-y-1">
            <div className="font-extrabold text-forest">
              {language === 'gu'
                ? 'લોન માટે ક્યાં અરજી કરવી? (SCA / CA / DIC)'
                : language === 'en'
                ? 'Where to Apply: State Channelizing Agency (SCA) / Channelizing Agency (CA)'
                : 'लोन कहाँ से मिलता है? राज्य चैनलाइजिंग एजेंसी (SCA) / जिला उद्योग केंद्र (DIC)'}
            </div>
            <p className="text-charcoal-muted leading-relaxed">
              {language === 'gu'
                ? 'રાહત દરની સરકારી લોન રાજ્ય ચેનલાઈઝિંગ એજન્સીઓ (SCAs), અધિકૃત એજન્સીઓ (CAs) અથવા જિલ્લા ઉદ્યોગ કેન્દ્ર (DIC) દ્વારા મળે છે. અંતિમ પાત્રતા તમારા જિલ્લામાં ચકાસો.'
                : language === 'en'
                ? 'Under concessional government credit schemes, loans are routed through State Channelizing Agencies (SCAs), Channelizing Agencies (CAs), or District Industries Centres (DIC). Confirm exact local eligibility before applying.'
                : 'रियायती सरकारी योजना के लोन राज्य चैनलाइजिंग एजेंसियों (SCAs), अधिकृत चैनलाइजिंग एजेंसियों (CAs) या जिला उद्योग केंद्र (DIC) के माध्यम से मिलते हैं। आवेदन से पहले अपने जिले में पात्रता की पुष्टि करें।'}
            </p>
          </div>

          {/* Disclaimer + Next CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-amber-50 border border-saffron/50 p-4">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <span>{lt(result.disclaimer, language)}</span>
            </div>
            <Link to="/repayment" className="btn-primary shrink-0 !py-2.5 !px-5 !text-sm">
              {lt(UI_TEXT.nav.repayment, language)} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
