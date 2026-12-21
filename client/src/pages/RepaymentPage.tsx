import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { CalendarClock, ArrowRight, Info, FileText, AlertTriangle, CheckCircle2, ShieldAlert, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { FINANCIAL_GLOSSARY, formatINR, lt, phaseLabel, UI_TEXT } from '../i18n/translations';
import { LoanCalcResult } from '../types';
import { SpeakButton } from '../components/VoiceControls';
import { JourneyStepper } from '../components/JourneyStepper';
import { ExplainButton } from '../components/ExplainButton';

export const RepaymentPage: React.FC = () => {
  const { language, draft, updateDraft, setLastHelpText } = useApp();
  const [loan, setLoan] = useState<LoanCalcResult | null>(null);
  const [cashFlow, setCashFlow] = useState<any[]>([]);
  const [roadmap, setRoadmap] = useState<any | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

  const estimatedMonthlyRevenue = draft.dailyCustomers * draft.sellingPrice * draft.workingDaysPerMonth;
  const estimatedMonthlyOpex =
    draft.dailyCustomers * draft.productCost * draft.workingDaysPerMonth +
    draft.rent +
    draft.electricity +
    draft.transport +
    draft.employees +
    draft.otherExpenses;

  useEffect(() => {
    api
      .getRepaymentSchedule({
        availableMargin: draft.availableMargin,
        moratoriumInterestMode: draft.moratoriumInterestMode,
        monthlyRevenue: estimatedMonthlyRevenue,
        monthlyOperatingExpenses: estimatedMonthlyOpex,
        monthsToProject: 12,
      })
      .then((res) => {
        setLoan(res.loan);
        setCashFlow(res.cashFlow);
      })
      .catch(() => {});

    api
      .getFinancialRoadmap({
        availableMargin: draft.availableMargin,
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
        singleBuyerRisk: ['dairy', 'poultry', 'agriculture', 'food-processing', 'manufacturing'].includes(draft.businessType),
        moratoriumInterestMode: draft.moratoriumInterestMode,
      })
      .then((rm) => setRoadmap(rm))
      .catch(() => {});
  }, [draft.availableMargin, draft.moratoriumInterestMode, draft.dailyCustomers, draft.sellingPrice, draft.productCost, draft.workingDaysPerMonth, draft.rent, draft.electricity, draft.transport, draft.employees, draft.otherExpenses, draft.workingCapitalMonths, draft.businessType]);

  useEffect(() => {
    setLastHelpText(
      language === 'en'
        ? 'See your full horizontal financial timeline from loan disbursal through moratorium, quarterly installments, and final payoff.'
        : language === 'gu'
        ? 'લોન મળ્યાથી મોરેટોરિયમ, ત્રિમાસિક હપ્તા અને અંતિમ ચુકવણી સુધીની સંપૂર્ણ સમય-રેખા અહીં જુઓ.'
        : 'लोन मिलने से लेकर मोरेटोरियम, तिमाही किस्त और अंतिम भुगतान तक की पूरी समय-रेखा (Timeline) यहाँ सरल रूप में देखें।'
    );
  }, [language]);

  const handleDownloadCsv = () => {
    if (!loan || !loan.schedule?.length) return;
    const header = ['Quarter', 'MonthRange', 'Phase', 'OpeningBalance', 'PrincipalDue', 'InterestDue', 'InstallmentAmount', 'ClosingBalance'];
    const rows = loan.schedule.map((r) => [
      r.label,
      r.monthRange,
      r.phase,
      r.openingBalance,
      r.principalDue,
      r.interestDue,
      r.installmentAmount,
      r.closingBalance,
    ]);
    const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyapar-shakti-repayment-schedule-${loan.scheme.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayedRows = showAllRows ? loan?.schedule || [] : (loan?.schedule || []).slice(0, 8);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <JourneyStepper currentStep={6} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest flex items-center gap-2">
            <CalendarClock className="h-7 w-7" />
            {lt(UI_TEXT.nav.repayment, language)}
          </h1>
          <p className="text-sm text-charcoal-muted">
            {language === 'en'
              ? 'Quarterly repayment schedule, moratorium interest options & 12-month cash flow'
              : language === 'gu'
              ? 'ત્રિમાસિક હપ્તા પત્રક, મોરેટોરિયમ વ્યાજ વિકલ્પ અને 12 મહિનાનો રોકડ પ્રવાહ'
              : 'तिमाही किस्त तालिका, मोरेटोरियम ब्याज विकल्प और 12 माह का नकद प्रवाह'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {loan && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="btn-secondary !min-h-[42px] !py-2 !px-3.5 !text-xs sm:!text-sm"
            >
              <Download className="h-4 w-4" />
              {language === 'gu' ? 'CSV ડાઉનલોડ' : language === 'en' ? 'Download CSV' : 'CSV डाउनलोड'}
            </button>
          )}
          {loan && <SpeakButton text={lt(loan.scheme.moratoriumNote, language)} />}
        </div>
      </div>

      {loan && (
        <div className="space-y-6">
          {/* UNIFIED 17-VALUE FINANCIAL ROADMAP, WARNINGS & DECISION SUMMARY */}
          {roadmap && (
            <div className="card-surface p-4 sm:p-6 space-y-4 border-2 border-forest/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-forest">
                  {language === 'gu'
                    ? 'એકીકૃત નાણાકીય રોડમેપ અને નિર્ણય સારાંશ'
                    : language === 'en'
                    ? 'Unified Financial Roadmap & Decision Summary'
                    : 'एकीकृत वित्तीय रोडमैप और निर्णय सारांश'}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                    roadmap.decisionStatus === 'FEASIBLE'
                      ? 'bg-forest-tint text-forest'
                      : roadmap.decisionStatus === 'FEASIBLE_WITH_ADJUSTMENTS'
                      ? 'bg-saffron-light text-amber-950'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {roadmap.decisionStatus === 'FEASIBLE' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  {roadmap.decisionStatus === 'FEASIBLE'
                    ? language === 'gu'
                      ? 'નાણાકીય રીતે યોગ્ય'
                      : language === 'hi'
                      ? 'व्यावहारिक'
                      : 'Feasible'
                    : roadmap.decisionStatus === 'FEASIBLE_WITH_ADJUSTMENTS'
                    ? language === 'gu'
                      ? 'સુધારા સાથે યોગ્ય'
                      : language === 'hi'
                      ? 'सुधार के साथ व्यावहारिक'
                      : 'Feasible w/ Adjustments'
                    : roadmap.decisionStatus === 'INSUFFICIENT_INFO'
                    ? language === 'gu'
                      ? 'અધૂરી માહિતી'
                      : language === 'hi'
                      ? 'अधूरी जानकारी'
                      : 'Insufficient Info'
                    : language === 'gu'
                    ? 'જોખમી'
                    : language === 'hi'
                    ? 'वित्तीय जोखिम'
                    : 'Financially Risky'}
                </span>
              </div>

              <p className="text-xs sm:text-sm font-semibold text-charcoal bg-offwhite rounded-xl p-3 border border-forest/10">
                {lt(roadmap.decisionSummary, language)}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                {[
                  { k: language === 'en' ? 'Project Cost' : language === 'gu' ? 'પ્રોજેક્ટ ખર્ચ' : 'कुल खर्च', v: formatINR(roadmap.summary.projectCost) },
                  { k: language === 'en' ? 'Potential Loan' : language === 'gu' ? 'સંભવિત લોન' : 'संभावित लोन', v: formatINR(roadmap.summary.potentialLoan) },
                  { k: language === 'en' ? 'Equipment (Est.)' : language === 'gu' ? 'સાધનો' : 'उपकरण (अनुमान)', v: formatINR(roadmap.summary.equipmentCost) },
                  { k: language === 'en' ? 'Rent Deposit' : language === 'gu' ? 'ડિપોઝિટ' : 'किराया डिपॉज़िट', v: formatINR(roadmap.summary.rentDeposit) },
                  { k: language === 'en' ? 'Initial Stock' : language === 'gu' ? 'શરૂઆતી માલ' : 'शुरुआती स्टॉक', v: formatINR(roadmap.summary.initialStock) },
                  { k: language === 'en' ? 'Working Capital' : language === 'gu' ? 'કાર્યશીલ મૂડી' : 'कार्यशील पूंजी', v: formatINR(roadmap.summary.workingCapital) },
                  { k: language === 'en' ? 'Cash Reserve' : language === 'gu' ? 'હાથ પર રોકડ' : 'नकद सुरक्षित', v: formatINR(roadmap.summary.cashReserve) },
                  { k: language === 'en' ? 'After-EMI Buffer' : language === 'gu' ? 'હપ્તા પછી બચત' : 'किस्त बाद बचत', v: formatINR(roadmap.summary.monthlyCashFlowAfterEmi) },
                ].map((b, i) => (
                  <div key={i} className="rounded-xl bg-offwhite p-2.5 border border-forest/10">
                    <div className="text-[10px] font-bold text-charcoal-muted">{b.k}</div>
                    <div className="text-sm font-extrabold text-forest mt-0.5">{b.v}</div>
                  </div>
                ))}
              </div>

              {(roadmap.warnings || []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-amber-900">
                    {language === 'gu' ? 'નાણાકીય ચેતવણીઓ:' : language === 'en' ? 'Automatic Financial Warnings:' : 'वित्तीय चेतावनियाँ:'}
                  </div>
                  {roadmap.warnings.map((w: any) => (
                    <div
                      key={w.code}
                      className={`rounded-xl p-2.5 text-xs font-semibold flex items-start gap-2 border ${
                        w.severity === 'HIGH'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-amber-50 border-saffron/40 text-amber-950'
                      }`}
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{lt(w, language)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* HORIZONTAL FINANCIAL TIMELINE */}
          <div className="card-surface p-5 sm:p-7 overflow-x-auto">
            <h2 className="text-lg font-extrabold text-charcoal mb-5">
              {language === 'en' ? 'Your Financial Timeline' : 'आपकी लोन यात्रा (समय-रेखा)'}
            </h2>
            <div className="min-w-[640px] flex items-start justify-between relative">
              <div className="absolute top-6 left-8 right-8 h-1.5 bg-gradient-to-r from-saffron via-forest to-emerald-600 rounded-full" />
              {[
                {
                  step: '1',
                  title: language === 'en' ? 'Loan Received' : 'लोन राशि',
                  value: formatINR(loan.potentialLoan),
                  sub: `${loan.scheme.annualInterestRate}% p.a.`,
                },
                {
                  step: '2',
                  title: language === 'en' ? 'Moratorium' : 'मोरेटोरियम',
                  value: `${loan.scheme.moratoriumMonths} ${language === 'en' ? 'months' : 'माह'}`,
                  sub: `${loan.moratoriumQuarters} Q • Int ~${formatINR(loan.moratoriumInterestEstimate)}`,
                },
                {
                  step: '3',
                  title: language === 'en' ? 'Repayment Start' : 'किस्त शुरू',
                  value: `M${loan.scheme.moratoriumMonths + 1}`,
                  sub: `Q${loan.moratoriumQuarters + 1}`,
                },
                {
                  step: '4',
                  title: language === 'en' ? 'Quarterly EMI' : 'तिमाही किस्त',
                  value: formatINR(loan.quarterlyInstallment),
                  sub: `${loan.repaymentQuarters} ${language === 'en' ? 'quarters' : 'तिमाही'}`,
                },
                {
                  step: '5',
                  title: language === 'en' ? 'Final Payoff' : 'अंतिम भुगतान',
                  value: `${loan.scheme.tenureYears} ${language === 'en' ? 'years' : 'वर्ष'}`,
                  sub: formatINR(loan.totalRepayment),
                },
              ].map((node) => (
                <div key={node.step} className="relative z-10 flex flex-col items-center text-center w-1/5 px-1">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-forest text-cream font-extrabold text-lg border-4 border-cream shadow-md">
                    {node.step}
                  </div>
                  <div className="mt-2.5 text-xs font-bold text-charcoal-muted">{node.title}</div>
                  <div className="text-base font-extrabold text-forest mt-0.5">{node.value}</div>
                  <div className="text-[11px] font-medium text-charcoal-muted">{node.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Moratorium Interest Mode Toggle */}
          <div className="card-surface p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-saffron/40 bg-amber-50/50">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-950">
                <Info className="h-4 w-4 text-amber-700" />
                {lt(FINANCIAL_GLOSSARY.moratorium.term, language)}
                <ExplainButton concept="moratorium" compact />
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">{lt(loan.scheme.moratoriumNote, language)}</p>
              {loan.firstRepaymentDate && (
                <div className="text-xs font-bold text-forest pt-1">
                  {language === 'gu'
                    ? `પ્રથમ હપ્તાની અંદાજિત તારીખ: ${loan.firstRepaymentDate}`
                    : language === 'en'
                    ? `Estimated First Repayment Date: ${loan.firstRepaymentDate}`
                    : `पहली किस्त की अनुमानित तिथि: ${loan.firstRepaymentDate}`}
                </div>
              )}
            </div>
            <div className="flex rounded-xl bg-white border border-forest/15 p-1 shrink-0">
              {[
                { id: 'ACCRUED_SEPARATELY' as const, label: language === 'en' ? 'Paid Separately' : language === 'gu' ? 'અલગ વ્યાજ' : 'अलग से ब्याज' },
                { id: 'CAPITALIZED' as const, label: language === 'en' ? 'Added to Principal' : language === 'gu' ? 'મૂળમાં ઉમેરો' : 'मूलधन में जोड़ें' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateDraft({ moratoriumInterestMode: m.id })}
                  className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    draft.moratoriumInterestMode === m.id ? 'bg-forest text-cream' : 'text-charcoal hover:bg-forest-tint'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 12-Month Cash Flow Chart */}
          <div className="card-surface p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-charcoal">
              {language === 'en' ? '12-Month Cash Inflow vs Outflow (Including EMI)' : language === 'gu' ? '12 મહિનાનો રોકડ પ્રવાહ (હપ્તા સહિત)' : '12 महीने का नकद आना बनाम जाना (किस्त सहित)'}
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashFlow} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5F2E9" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: any) => formatINR(Number(val))} />
                  <Area type="monotone" dataKey="inflow" name={language === 'en' ? 'Cash Inflow' : language === 'gu' ? 'આવતી રોકડ' : 'आने वाला नकद'} stroke="#176B45" fill="#E5F2E9" strokeWidth={2.5} />
                  <Area type="monotone" dataKey="totalOutflow" name={language === 'en' ? 'Total Outflow' : language === 'gu' ? 'ખર્ચ + હપ્તો' : 'खर्च + किस्त'} stroke="#F4A340" fill="#FDE8C8" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 12-Month Combined Financial Roadmap Table (from roadmap.monthlyTimeline) */}
          {roadmap?.monthlyTimeline?.length > 0 && (
            <div className="card-surface p-5 sm:p-6 space-y-3 overflow-x-auto">
              <h2 className="text-base sm:text-lg font-extrabold text-charcoal">
                {language === 'gu'
                  ? '12 મહિનાનું સંયુક્ત રોકડ પ્રવાહ અને હપ્તા પત્રક'
                  : language === 'en'
                  ? '12-Month Combined Cash Flow & Cumulative Balance'
                  : '12 महीने का संयुक्त नकद प्रवाह एवं कुल बचत तालिका'}
              </h2>
              <table className="w-full text-xs text-left min-w-[700px]">
                <thead className="bg-forest-tint text-forest">
                  <tr>
                    <th className="py-2 px-2.5 rounded-l-xl">{language === 'gu' ? 'મહિનો' : language === 'en' ? 'Month' : 'माह'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'આવક' : language === 'en' ? 'Revenue' : 'बिक्री'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'માલ ખર્ચ' : language === 'en' ? 'Product' : 'माल लागत'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'સ્થિર ખર્ચ' : language === 'en' ? 'Opex' : 'निश्चित खर्च'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'હપ્તો' : language === 'en' ? 'Loan EMI' : 'लोन किस्त'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'મોરે. વ્યાજ' : language === 'en' ? 'Morat. Int.' : 'मोरे. ब्याज'}</th>
                    <th className="py-2 px-2.5 text-right">{language === 'gu' ? 'ચોખ્ખો પ્રવાહ' : language === 'en' ? 'Net Cash' : 'शुद्ध नकद'}</th>
                    <th className="py-2 px-2.5 text-right rounded-r-xl">{language === 'gu' ? 'કુલ રોકડ બેલેન્સ' : language === 'en' ? 'Cumulative Cash' : 'संचित नकद शेष'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/10">
                  {roadmap.monthlyTimeline.map((row: any) => (
                    <tr key={row.month} className={row.inMoratorium ? 'bg-amber-50/40' : ''}>
                      <td className="py-2 px-2.5 font-bold">
                        {row.label}{' '}
                        {row.inMoratorium && (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900">
                            {language === 'gu' ? 'છૂટ' : language === 'en' ? 'Morat.' : 'छूट'}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right">{formatINR(row.revenue)}</td>
                      <td className="py-2 px-2.5 text-right">{formatINR(row.productExpenses)}</td>
                      <td className="py-2 px-2.5 text-right">{formatINR(row.operatingExpenses)}</td>
                      <td className="py-2 px-2.5 text-right font-semibold text-forest">{formatINR(row.loanPayment)}</td>
                      <td className="py-2 px-2.5 text-right">{formatINR(row.moratoriumInterest)}</td>
                      <td className={`py-2 px-2.5 text-right font-bold ${row.netCashFlow >= 0 ? 'text-forest' : 'text-rose-700'}`}>
                        {formatINR(row.netCashFlow)}
                      </td>
                      <td className={`py-2 px-2.5 text-right font-extrabold ${row.cumulativeCash >= 0 ? 'text-charcoal' : 'text-rose-700'}`}>
                        {formatINR(row.cumulativeCash)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[11px] text-charcoal-muted">
                {language === 'gu'
                  ? 'નોંધ: સંચિત રોકડ બેલેન્સ તમારા અંદાજિત કેશ રિઝર્વથી શરૂ થાય છે. આ અંદાજ છે.'
                  : language === 'en'
                  ? 'Note: Cumulative balance starts from your initial cash reserve. Figures are planning estimates, not guaranteed cash flows.'
                  : 'नोट: संचित नकद शेष आपके शुरुआती नकद सुरक्षित राशि (Cash Reserve) से शुरू होता है। ये अनुमानित आंकड़े हैं।'}
              </p>
            </div>
          )}

          {/* Quarterly Repayment Table */}
          <div className="card-surface p-5 sm:p-6 space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-charcoal">
                {language === 'en'
                  ? 'Quarterly Repayment Schedule'
                  : language === 'gu'
                  ? 'ત્રિમાસિક હપ્તા વિગત'
                  : 'तिमाही किस्त विवरण'}
              </h2>
              <div className="text-xs font-bold text-charcoal-muted">
                {language === 'gu' ? 'કુલ વ્યાજ:' : language === 'hi' ? 'कुल ब्याज:' : 'Total Interest:'}{' '}
                <span className="text-forest">{formatINR(loan.totalInterestIncludingMoratorium)}</span> |{' '}
                {language === 'gu' ? 'કુલ ચુકવણી:' : language === 'hi' ? 'कुल भुगतान:' : 'Total Repayment:'}{' '}
                <span className="text-charcoal">{formatINR(loan.totalRepayment)}</span>
              </div>
            </div>
            <table className="w-full text-xs sm:text-sm text-left min-w-[600px]">
              <thead className="bg-forest-tint text-forest">
                <tr>
                  <th className="py-2.5 px-3 rounded-l-xl">{language === 'en' ? 'Quarter' : language === 'gu' ? 'ત્રિમાસિક' : 'तिमाही'}</th>
                  <th className="py-2.5 px-3">{language === 'en' ? 'Phase' : language === 'gu' ? 'તબક્કો' : 'चरण'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'en' ? 'Opening' : language === 'gu' ? 'શરૂઆતી બાકી' : 'शुरुआती शेष'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'en' ? 'Principal' : language === 'gu' ? 'મૂળ રકમ' : 'मूलधन'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'en' ? 'Interest' : language === 'gu' ? 'વ્યાજ' : 'ब्याज'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'en' ? 'Installment' : language === 'gu' ? 'હપ્તો' : 'किस्त'}</th>
                  <th className="py-2.5 px-3 text-right rounded-r-xl">{language === 'en' ? 'Remaining' : language === 'gu' ? 'બાકી લોન' : 'बकाया लोन'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-forest/10">
                {displayedRows.map((row) => (
                  <tr key={row.quarter} className={row.phase === 'MORATORIUM' ? 'bg-amber-50/60' : ''}>
                    <td className="py-2.5 px-3 font-bold">
                      {row.label} <span className="text-charcoal-muted font-normal">({row.monthRange})</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={row.phase === 'MORATORIUM' ? 'badge-estimate' : 'badge-verified'}>
                        {phaseLabel(row.phase, language)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatINR(row.openingBalance)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(row.principalDue)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(row.interestDue)}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-forest">{formatINR(row.installmentAmount)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(row.closingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {(loan.schedule || []).length > 8 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllRows(!showAllRows)}
                  className="btn-secondary !py-2 !px-4 !text-xs"
                >
                  {showAllRows
                    ? language === 'en'
                      ? 'Show Less'
                      : language === 'gu'
                      ? 'ઓછું બતાવો'
                      : 'कम दिखाएं'
                    : language === 'en'
                    ? `Show All ${loan.schedule.length} Quarters`
                    : language === 'gu'
                    ? `બધા ${loan.schedule.length} ત્રિમાસિક બતાવો`
                    : `सभी ${loan.schedule.length} तिमाहियाँ दिखाएं`}
                </button>
                <Link to="/reports" className="btn-primary !py-2.5 !px-5 !text-sm">
                  <FileText className="h-4 w-4" />
                  {lt(UI_TEXT.nav.reports, language)} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
