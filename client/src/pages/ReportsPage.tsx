import React, { useEffect, useState } from 'react';
import {
  FileText,
  Download,
  Printer,
  Share2,
  BookmarkCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatINR, lt, UI_TEXT } from '../i18n/translations';
import { FeasibilityResult, LoanCalcResult } from '../types';
import { VyaparShaktiLogo } from '../components/VyaparShaktiLogo';
import { SpeakButton } from '../components/VoiceControls';
import { JourneyStepper } from '../components/JourneyStepper';

export const ReportsPage: React.FC = () => {
  const { language, draft, categories, setLastHelpText } = useApp();
  const [loan, setLoan] = useState<LoanCalcResult | null>(null);
  const [feas, setFeas] = useState<FeasibilityResult | null>(null);
  const [market, setMarket] = useState<any | null>(null);
  const [roadmap, setRoadmap] = useState<any | null>(null);
  const [pricingData, setPricingData] = useState<any | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const cat = categories.find((c) => c.slug === draft.businessType) || categories[0];

  useEffect(() => {
    Promise.all([
      api.calculateLoan({
        availableMargin: draft.availableMargin,
        moratoriumInterestMode: draft.moratoriumInterestMode,
      }),
      api.calculateFeasibility({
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
      }),
      api.analyzeMarket({
        locationName: draft.locationName || 'Anand, Gujarat',
        radiusKm: Math.min(10, Math.max(5, draft.radiusKm || 7)),
        businessSlug: draft.businessType || 'dairy',
        latitude: draft.selectedLocation?.lat,
        longitude: draft.selectedLocation?.lng,
        state: draft.selectedLocation?.state,
        district: draft.selectedLocation?.district,
        availableMargin: draft.availableMargin,
        manualCompetitorCount: (draft.manualCompetitors || []).filter((m) => m.verificationStatus !== 'CLOSED').length,
        manualHouseholds: draft.observedHouseholds || undefined,
        hasSpace: draft.hasSpace ?? true,
      }),
      api.getFinancialRoadmap({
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
      }),
    ])
      .then(([l, f, m, rm]) => {
        setLoan(l);
        setFeas(f);
        setMarket(m);
        setRoadmap(rm);
        api
          .analyzePricing({
            businessSlug: draft.businessType || 'dairy',
            purchaseCost: draft.productCost,
            transportCost: Math.round(draft.transport / Math.max(1, draft.dailyCustomers * 26)),
            desiredMarginPct: 25,
            state: draft.selectedLocation?.state,
            district: draft.selectedLocation?.district,
            addressableHouseholds: draft.observedHouseholds || m?.demographics?.estimatedHouseholdsInRadius,
            potentialCustomers: m?.customerSegmentation?.totalPotentialCustomers,
            userObservedPrices: (draft.manualCompetitors || [])
              .filter((mc) => Number(mc.sellingPrice) > 0)
              .map((mc) => ({ name: mc.name, unit: 'unit', price: Number(mc.sellingPrice) })),
          })
          .then(setPricingData)
          .catch(() => {});
      })
      .catch(() => {});

    setLastHelpText(
      language === 'en'
        ? 'Your complete 15-section business report. Download PDF, print cleanly in Hindi/Gujarati/English, share or save.'
        : 'यह आपकी 15 बिंदुओं वाली संपूर्ण व्यवसाय रिपोर्ट है। आप इसे PDF में डाउनलोड, प्रिंट, शेयर या सेव कर सकते हैं।'
    );
  }, [draft]);

  const buildPayload = () => ({
    title: `${draft.selectedBusinessTitle || (cat ? lt(cat.name, language) : 'Business')} Report`,
    language,
    isDemo: false,
    reportData: {
      overview: {
        businessTitle: cat ? cat.name : { en: draft.businessType, hi: draft.businessType, gu: draft.businessType },
        businessTitleEn: cat ? cat.name.en : 'Rural Small Business',
        category: cat ? cat.name : { en: 'MSME', hi: 'MSME', gu: 'MSME' },
        categoryEn: cat ? cat.name.en : 'MSME',
        locationName: draft.locationName,
        hasSpace: draft.hasSpace,
        observedHouseholds: draft.observedHouseholds,
        observedCompetitorsCount: draft.observedCompetitorsCount,
        manualCompetitors: draft.manualCompetitors || [],
        selectedEquipment: draft.selectedEquipment || [],
      },
      loan,
      feasibility: feas,
      market,
      roadmap,
      pricing: pricingData,
    },
  });

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const blob = await api.exportPdfBlob(buildPayload());
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vyapar-shakti-${draft.businessType || 'report'}-${language}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(language === 'en' ? 'PDF downloaded!' : language === 'gu' ? 'PDF ડાઉનલોડ થઈ ગઈ!' : 'PDF डाउनलोड हो गई!');
    } catch (e: any) {
      setStatusMsg(e.message || 'PDF export failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleSave = async () => {
    try {
      await api.generateReport(buildPayload());
      setStatusMsg(language === 'en' ? 'Report saved!' : language === 'gu' ? 'રિપોર્ટ સેવ થઈ ગઈ!' : 'रिपोर्ट सेव हो गई!');
    } catch (e: any) {
      setStatusMsg(e.message || 'Could not save report');
    }
  };

  const handleShare = async () => {
    const shareText = `Vyapar Shakti Report: ${cat ? lt(cat.name, language) : ''} | Project Cost: ${formatINR(
      loan?.projectCost
    )} | Potential Loan: ${formatINR(loan?.potentialLoan)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Vyapar Shakti Report', text: shareText });
      } else {
        await navigator.clipboard.writeText(shareText);
        setStatusMsg(language === 'en' ? 'Summary copied to clipboard!' : language === 'gu' ? 'સારાંશ કોપી થઈ ગયો!' : 'सारांश कॉपी हो गया!');
      }
    } catch {
      setStatusMsg(shareText);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <JourneyStepper currentStep={7} />
      {/* Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest flex items-center gap-2">
            <FileText className="h-7 w-7" />
            {lt(UI_TEXT.nav.reports, language)}
          </h1>
          <p className="text-sm text-charcoal-muted">
            {language === 'en'
              ? 'Complete 20-point business feasibility & financing report'
              : language === 'gu'
              ? '20 મુદ્દાઓવાળી સંપૂર્ણ વ્યવસાય અને નાણાકીય રિપોર્ટ'
              : '20 बिंदुओं वाली संपूर्ण व्यवसाय एवं वित्तीय रिपोर्ट'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadPdf} disabled={downloading} className="btn-primary !py-2.5 !px-4 !text-sm">
            <Download className="h-4 w-4" />
            {downloading ? '...' : 'PDF'}
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary !py-2.5 !px-4 !text-sm">
            <Printer className="h-4 w-4" />
            {lt(UI_TEXT.common.print, language)}
          </button>
          <button type="button" onClick={handleShare} className="btn-secondary !py-2.5 !px-4 !text-sm">
            <Share2 className="h-4 w-4" />
            {lt(UI_TEXT.common.share, language)}
          </button>
          <button type="button" onClick={handleSave} className="btn-saffron !py-2.5 !px-4 !text-sm">
            <BookmarkCheck className="h-4 w-4" />
            {lt(UI_TEXT.common.save, language)}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="no-print rounded-2xl bg-forest-tint border border-forest/20 px-4 py-2.5 text-sm font-bold text-forest flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}

      {/* Printable Report Document */}
      <div className="card-surface p-6 sm:p-10 space-y-6 border-2 border-forest/15">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-forest/15 pb-5">
          <VyaparShaktiLogo />
          <div className="text-right">
            <div className="text-xs font-extrabold uppercase text-forest">
              {language === 'en' ? 'Business Advisory Report' : 'व्यवसाय सलाह रिपोर्ट'}
            </div>
            <div className="text-xs text-charcoal-muted">
              {new Date().toLocaleDateString('en-IN')} • {draft.locationName}
            </div>
          </div>
        </div>

        {/* 1-3: Overview, Market, Competitors */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-offwhite p-4 border border-forest/10">
            <div className="text-xs font-extrabold text-forest">
              1. {language === 'en' ? 'Business Overview' : language === 'gu' ? 'વ્યવસાય પરિચય' : 'व्यवसाय परिचय'}
            </div>
            <div className="text-lg font-extrabold mt-1">{cat ? lt(cat.name, language) : draft.businessType}</div>
            <div className="text-xs text-charcoal-muted mt-1">
              {draft.locationName} •{' '}
              {draft.hasSpace
                ? language === 'gu' ? 'જગ્યા ઉપલબ્ધ' : language === 'hi' ? 'जगह उपलब्ध' : 'Space ready'
                : language === 'gu' ? 'જગ્યા જરૂરી' : language === 'hi' ? 'जगह चाहिए' : 'Space needed'}
            </div>
          </div>
          <div className="rounded-2xl bg-offwhite p-4 border border-forest/10">
            <div className="text-xs font-extrabold text-forest">
              2. {language === 'en' ? 'Market Reach' : language === 'gu' ? 'સ્થાનિક બજાર' : 'स्थानीय बाजार'}
            </div>
            <div className="text-lg font-extrabold mt-1">{draft.radiusKm} km radius</div>
            <div className="text-xs text-charcoal-muted mt-1">
              {market?.demographics
                ? language === 'gu'
                  ? `~${Number(market.demographics.estimatedHouseholdsInRadius || 0).toLocaleString('en-IN')} અંદાજિત પરિવારો (Census 2011)`
                  : language === 'hi'
                  ? `~${Number(market.demographics.estimatedHouseholdsInRadius || 0).toLocaleString('en-IN')} अनुमानित परिवार (Census 2011)`
                  : `~${Number(market.demographics.estimatedHouseholdsInRadius || 0).toLocaleString('en-IN')} est. households (Census 2011)`
                : language === 'gu'
                ? 'સ્થાનિક તપાસ કરો'
                : language === 'hi'
                ? 'स्थानीय पुष्टि करें'
                : 'Verify locally'}
            </div>
          </div>
          <div className="rounded-2xl bg-offwhite p-4 border border-forest/10">
            <div className="text-xs font-extrabold text-forest">3. {language === 'en' ? 'Competitors' : language === 'gu' ? 'હરીફ સ્થિતિ' : 'प्रतिस्पर्धी स्थिति'}</div>
            <div className="text-lg font-extrabold mt-1">
              {market?.competitorsData?.status === 'LIVE_OSM_DATA'
                ? `${market.competitorsData.competitors.length} OSM + ${(draft.manualCompetitors || []).length} ${
                    language === 'gu' ? 'જાતે ઉમેરેલ' : language === 'hi' ? 'स्वयं जोड़े' : 'Manual'
                  }`
                : `${(draft.manualCompetitors || []).length} ${
                    language === 'gu' ? 'જાતે ઉમેરેલ' : language === 'hi' ? 'स्वयं जोड़े' : 'Manual'
                  }`}
            </div>
            {(draft.manualCompetitors || []).length > 0 && (
              <div className="text-[11px] text-charcoal-muted mt-1">
                {(draft.manualCompetitors || []).map((c) => `${c.name} (${c.distanceKm} km)`).join(', ')}
              </div>
            )}
            <div className="text-xs text-charcoal-muted mt-1">
              {language === 'gu'
                ? 'કોઈ નકલી હરીફો ઉમેરેલ નથી.'
                : language === 'hi'
                ? 'कोई नकली दुकानें शामिल नहीं हैं।'
                : 'No fabricated competitors listed.'}
            </div>
          </div>
        </div>

        {/* 4-5: SWOT & Risks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-forest-tint/50 p-4 border border-forest/15 space-y-1.5">
            <h3 className="text-sm font-extrabold text-forest">4. SWOT Highlights</h3>
            <p className="text-xs text-charcoal">
              <b>S:</b> {market ? lt(market.swot.strengths[0], language) : '—'}<br />
              <b>W:</b> {market ? lt(market.swot.weaknesses[0], language) : '—'}<br />
              <b>O:</b> {market ? lt(market.swot.opportunities[0], language) : '—'}<br />
              <b>T:</b> {market ? lt(market.swot.threats[0], language) : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-amber-50 p-4 border border-saffron/40 space-y-1.5">
            <h3 className="text-sm font-extrabold text-amber-950">
              5. {language === 'en' ? 'Business Risks' : language === 'gu' ? 'મુખ્ય જોખમો' : 'प्रमुख जोखिम'}
            </h3>
            <p className="text-xs text-amber-900 space-y-1">
              <span>{market ? lt(market.seasonalAndSupplyRisks, language) : '—'}</span>
              {market?.singleBuyerDependencyRisk && (
                <>
                  <br />
                  <b className="text-amber-950">{lt(market.singleBuyerDependencyRisk, language)}</b>
                </>
              )}
            </p>
          </div>
        </div>

        {/* 6-8: Pricing, Revenue & Scenarios */}
        {feas && (
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-forest border-b border-forest/10 pb-1.5">
              6–8.{' '}
              {language === 'en'
                ? 'Regional Pricing, Revenue, Expenses & Profitability Scenarios'
                : language === 'gu'
                ? 'પ્રાદેશિક ભાવ, આવક, ખર્ચ અને નફાના અંદાજ'
                : 'क्षेत्रीय मूल्य, आय, खर्च और लाभ परिदृश्य'}
            </h3>
            {market?.pricingBenchmark?.economyPrice && (
              <div className="rounded-xl bg-forest-tint/50 border border-forest/15 px-3 py-2 text-xs font-bold text-forest">
                {language === 'gu'
                  ? `પ્રાદેશિક ખરીદ શક્તિ (${market.pricingBenchmark.purchasingPowerTier}): સસ્તો ${formatINR(market.pricingBenchmark.economyPrice)} | શ્રેષ્ઠ ${formatINR(market.pricingBenchmark.indicativeSellingPrice)} | પ્રીમિયમ ${formatINR(market.pricingBenchmark.valueAddPrice)} | અંદાજિત માસિક બજાર મૂલ્ય: ${formatINR(market.pricingBenchmark.estimatedMonthlyLocalMarketValue)}`
                  : language === 'hi'
                  ? `क्षेत्रीय क्रय शक्ति (${market.pricingBenchmark.purchasingPowerTier}): किफायती ${formatINR(market.pricingBenchmark.economyPrice)} | उचित ${formatINR(market.pricingBenchmark.indicativeSellingPrice)} | प्रीमियम ${formatINR(market.pricingBenchmark.valueAddPrice)} | अनुमानित मासिक बाजार मूल्य: ${formatINR(market.pricingBenchmark.estimatedMonthlyLocalMarketValue)}`
                  : `Regional Purchasing Power (${market.pricingBenchmark.purchasingPowerTier}): Economy ${formatINR(market.pricingBenchmark.economyPrice)} | Optimal ${formatINR(market.pricingBenchmark.indicativeSellingPrice)} | Value-Add ${formatINR(market.pricingBenchmark.valueAddPrice)} | Est. Monthly Market Value: ${formatINR(market.pricingBenchmark.estimatedMonthlyLocalMarketValue)}`}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded-xl bg-offwhite p-3">
                <div className="text-[11px] font-bold text-charcoal-muted">6. Price / Cost</div>
                <div className="text-sm font-extrabold">{formatINR(draft.sellingPrice)} / {formatINR(draft.productCost)}</div>
              </div>
              <div className="rounded-xl bg-offwhite p-3">
                <div className="text-[11px] font-bold text-charcoal-muted">7. Monthly Revenue</div>
                <div className="text-sm font-extrabold text-forest">{formatINR(feas.normal.monthlyRevenue)}</div>
              </div>
              <div className="rounded-xl bg-offwhite p-3">
                <div className="text-[11px] font-bold text-charcoal-muted">7. Monthly Opex</div>
                <div className="text-sm font-extrabold text-amber-800">{formatINR(feas.normal.monthlyTotalExpenses)}</div>
              </div>
              <div className="rounded-xl bg-forest-tint p-3">
                <div className="text-[11px] font-bold text-forest">Normal Est. Profit</div>
                <div className="text-sm font-extrabold text-forest">{formatINR(feas.normal.monthlyOperatingProfit)}</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
              {feas.scenarios.map((s) => (
                <div key={s.id} className="rounded-xl border border-forest/10 p-2.5 bg-white">
                  <div className="font-bold text-charcoal-muted">{lt(s.label, language)}</div>
                  <div className={`text-sm font-extrabold mt-0.5 ${s.isProfitable ? 'text-forest' : 'text-rose-700'}`}>
                    {formatINR(s.monthlyOperatingProfit)}/mo
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9-14: Project Cost, Margin, Loan, Scheme, Repayment, Working Capital */}
        {loan && feas && (
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-forest border-b border-forest/10 pb-1.5">
              9–14. {language === 'en' ? 'Project Financing, Scheme, Repayment & Working Capital' : 'परियोजना लागत, योगदान, लोन योजना, किस्त और कार्यशील पूंजी'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-offwhite p-3"><b>9. Project Cost:</b> {formatINR(loan.projectCost)}</div>
              <div className="rounded-xl bg-offwhite p-3"><b>10. Margin:</b> {formatINR(loan.effectiveMargin)} ({loan.marginPctActual}%)</div>
              <div className="rounded-xl bg-forest text-cream p-3"><b>11. Potential Loan:</b> {formatINR(loan.potentialLoan)}</div>
              <div className="rounded-xl bg-offwhite p-3"><b>12. Scheme:</b> {lt(loan.scheme.name, language)} ({loan.scheme.annualInterestRate}%, {loan.scheme.tenureYears} yr)</div>
              <div className="rounded-xl bg-offwhite p-3"><b>13. Quarterly EMI:</b> {formatINR(loan.quarterlyInstallment)} ({loan.repaymentQuarters} Q{loan.firstRepaymentDate ? ` • ${loan.firstRepaymentDate}` : ''})</div>
              <div className="rounded-xl bg-saffron-light p-3"><b>14. Working Capital:</b> {formatINR(feas.recommendedWorkingCapital)}</div>
            </div>
            {(draft.selectedEquipment || []).filter((e) => e.selected).length > 0 && (
              <div className="rounded-xl bg-forest-tint/40 border border-forest/20 p-3 text-xs">
                <b className="text-forest">
                  {language === 'gu'
                    ? '3D સેટઅપ સાધનો:'
                    : language === 'hi'
                    ? '3D सेटअप उपकरण:'
                    : 'Selected 3D Setup Equipment:'}
                </b>{' '}
                {(draft.selectedEquipment || [])
                  .filter((e) => e.selected)
                  .map((e) => `${lt(e.name, language)} (${formatINR(e.cost)})`)
                  .join(', ')}{' '}
                — <b>{formatINR((draft.selectedEquipment || []).filter((e) => e.selected).reduce((s, e) => s + e.cost, 0))}</b>
              </div>
            )}
          </div>
        )}

        {/* Share 3: Opportunity Score, Customer Segmentation & Market Size */}
        {(market?.opportunityAnalysis || market?.customerSegmentation || pricingData?.marketSize) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {market?.opportunityAnalysis && (
              <div className="rounded-2xl bg-forest-tint/40 p-4 border border-forest/15">
                <div className="text-xs font-extrabold text-forest">
                  {language === 'gu' ? 'તક સ્કોર' : language === 'hi' ? 'अवसर स्कोर' : 'Opportunity Score'}
                </div>
                <div className="text-2xl font-extrabold text-forest mt-1">
                  {market.opportunityAnalysis.scoreOutOf100}/100
                </div>
                <div className="text-[11px] text-charcoal-muted mt-0.5">
                  {language === 'gu' ? 'વિશ્વસનીયતા:' : language === 'hi' ? 'विश्वसनीयता:' : 'Confidence:'}{' '}
                  <b>{market.opportunityAnalysis.confidenceLevel}</b>
                </div>
              </div>
            )}
            {market?.customerSegmentation && (
              <div className="rounded-2xl bg-offwhite p-4 border border-forest/10">
                <div className="text-xs font-extrabold text-forest">
                  {language === 'gu' ? 'અંદાજિત સંભવિત ગ્રાહકો' : language === 'hi' ? 'अनुमानित संभावित ग्राहक' : 'Potential Customers (Est.)'}
                </div>
                <div className="text-2xl font-extrabold text-charcoal mt-1">
                  ~{Number(market.customerSegmentation.totalPotentialCustomers || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-charcoal-muted mt-0.5">
                  {lt(market.customerSegmentation.note, language)}
                </div>
              </div>
            )}
            {pricingData?.marketSize && (
              <div className="rounded-2xl bg-amber-50 p-4 border border-saffron/40">
                <div className="text-xs font-extrabold text-amber-950">
                  {language === 'gu' ? 'બજાર કદ (TAM / SAM)' : language === 'hi' ? 'बाजार आकार (TAM / SAM)' : 'Market Size (TAM / SAM)'}
                </div>
                <div className="text-sm font-extrabold text-charcoal mt-1">
                  TAM: {formatINR(pricingData.marketSize.totalAddressableMarketMonthly)}/mo
                </div>
                <div className="text-xs font-bold text-forest">
                  SAM: {formatINR(pricingData.marketSize.serviceableMarketMonthly)}/mo
                </div>
                <div className="text-[11px] text-amber-900 mt-0.5">
                  Initial: {formatINR(pricingData.marketSize.estimatedMonthlySalesOpportunity)}/mo
                </div>
              </div>
            )}
          </div>
        )}

        {/* Share 3: Integrated Financial Decision Summary & Warnings */}
        {roadmap && (
          <div className="rounded-2xl bg-offwhite p-4 border-2 border-forest/15 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-forest">
                {language === 'gu'
                  ? 'એકીકૃત નાણાકીય નિર્ણય સારાંશ'
                  : language === 'hi'
                  ? 'एकीकृत वित्तीय निर्णय सारांश'
                  : 'Financial Decision Summary'}
              </div>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
                  roadmap.decisionStatus === 'FEASIBLE'
                    ? 'bg-forest-tint text-forest'
                    : roadmap.decisionStatus === 'FEASIBLE_WITH_ADJUSTMENTS'
                    ? 'bg-saffron-light text-amber-950'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {roadmap.decisionStatus === 'FEASIBLE'
                  ? language === 'gu' ? 'યોગ્ય' : language === 'hi' ? 'व्यावहारिक' : 'Feasible'
                  : roadmap.decisionStatus === 'FEASIBLE_WITH_ADJUSTMENTS'
                  ? language === 'gu' ? 'સુધારા સાથે યોગ્ય' : language === 'hi' ? 'सुधार के साथ व्यावहारिक' : 'Feasible w/ Adjustments'
                  : roadmap.decisionStatus === 'INSUFFICIENT_INFO'
                  ? language === 'gu' ? 'અધૂરી માહિતી' : language === 'hi' ? 'अधूरी जानकारी' : 'Insufficient Info'
                  : language === 'gu' ? 'જોખમી' : language === 'hi' ? 'वित्तीय जोखिम' : 'Financially Risky'}
              </span>
            </div>
            <p className="text-xs text-charcoal">{lt(roadmap.decisionSummary, language)}</p>
            {(roadmap.warnings || []).length > 0 && (
              <ul className="space-y-1 text-xs text-amber-950">
                {roadmap.warnings.slice(0, 4).map((w: any) => (
                  <li key={w.code}>• {lt(w, language)}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* 15. Next Steps */}
        <div className="rounded-2xl bg-offwhite p-5 border border-forest/10 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-forest">
              15.{' '}
              {language === 'en'
                ? 'Recommended Next Steps'
                : language === 'gu'
                ? 'આગળના જરૂરી પગલાં'
                : 'अगले ज़रूरी कदम'}
            </h3>
            {loan && <SpeakButton text={lt(loan.explanations.level1Simple, language)} compact />}
          </div>
          <ul className="space-y-1.5 text-sm text-charcoal">
            <li>• {language === 'en' ? 'Visit 3 nearby shops/mandis to verify prices and actual customer demand.' : language === 'gu' ? 'નજીકની 3 દુકાનો/મંડીમાં જઈને ભાવ અને સાચી માંગ ચકાસો.' : 'अपने आसपास की 3 दुकानों/मंडी में जाकर दाम और वास्तविक मांग जाँचें।'}</li>
            <li>• {language === 'en' ? 'Arrange shop space, electricity/water and basic Udyam / FSSAI registration where required.' : language === 'gu' ? 'દુકાનની જગ્યા, વીજળી-પાણી અને જરૂર મુજબ ઉદ્યમ / FSSAI રજિસ્ટ્રેશન કરો.' : 'दुकान की जगह, बिजली-पानी और आवश्यकतानुसार उद्यम / FSSAI पंजीकरण की तैयारी करें।'}</li>
            <li>• {language === 'en' ? 'Take ID proof, bank passbook and this indicative estimate to your bank/agency to confirm loan rules.' : language === 'gu' ? 'ઓળખપત્ર, બેંક પાસબુક અને આ અંદાજિત રિપોર્ટ સાથે બેંક/એજન્સીમાં લોન નિયમો ચકાસો.' : 'पहचान पत्र, बैंक पासबुक और इस अनुमानित रिपोर्ट के साथ बैंक/संस्था से लोन नियम की पुष्टि करें।'}</li>
            <li>• {language === 'en' ? 'Maintain at least 2 months of operating expenses as a working capital buffer.' : language === 'gu' ? 'ઓછામાં ઓછા 2 મહિનાના ખર્ચ જેટલી કાર્યશીલ મૂડી અલગ સુરક્ષિત રાખો.' : 'कम से कम 2 माह के खर्च जितनी कार्यशील पूंजी सुरक्षित रखें।'}</li>
            {market?.scaGuidance && (
              <li className="pt-1 text-forest font-bold">
                • SCA / CA: {market.scaGuidance.agencies}
              </li>
            )}
          </ul>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-saffron p-4 flex items-start gap-2.5 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{lt(UI_TEXT.common.disclaimerShort, language)}</span>
        </div>
      </div>
    </div>
  );
};
