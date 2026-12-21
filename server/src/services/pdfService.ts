import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Language, ReportRecord } from '../types/domain.js';
import { formatINR } from './financeEngine.js';

const execFileAsync = promisify(execFile);

function findHeadlessBrowser(): string | null {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const pick = (obj: any, lang: Language, fallback = ''): string => {
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  return obj[lang] || obj.en || obj.hi || obj.gu || fallback;
};

function buildLocalizedReportHtml(report: ReportRecord): string {
  const lang: Language = report.language || 'hi';
  const r = report.reportData as Record<string, any>;
  const loan = r?.loan || {};
  const feas = r?.feasibility || {};
  const market = r?.market || {};
  const roadmap = r?.roadmap || {};
  const pricing = r?.pricing || {};

  const labels = {
    en: {
      brand: 'Vyapar Shakti',
      sub: 'Hyper-Local Rural Business Advisory & Financial Report',
      reportId: 'Report ID',
      date: 'Date',
      s1: '1. Business Overview',
      business: 'Business',
      category: 'Category',
      location: 'Location',
      space: 'Shop / Space',
      spaceYes: 'Available',
      spaceNo: 'Needs Arrangement',
      s2: '2. Project Financing (Indicative 90:10 Model)',
      margin: 'Margin Money (Your own money)',
      projectCost: 'Total Project Cost',
      loanAmt: 'Potential Loan',
      scheme: 'Matched Scheme',
      rate: 'Interest Rate',
      tenure: 'Repayment Tenure',
      moratorium: 'Moratorium (grace period)',
      s3: '3. Repayment Summary',
      quarterlyEmi: 'Estimated Quarterly Installment',
      moratInt: 'Estimated Moratorium Interest',
      totalInt: 'Total Estimated Interest',
      totalRepay: 'Total Estimated Repayment',
      quarters: 'Repayment Quarters',
      s4: '4. Feasibility, Revenue & Expenses (Estimates)',
      customers: 'Expected Daily Customers',
      priceCost: 'Avg Selling Price / Unit Cost',
      monthlyRev: 'Monthly Sales (Revenue)',
      monthlyExp: 'Monthly Total Expenses',
      monthlyProfit: 'Estimated Monthly Operating Profit/Loss',
      breakEven: 'Break-Even Customers / Day',
      wc: 'Working Capital (cash for daily operations)',
      s5: '5. Demand Scenario Comparison',
      s6: '6. Local Market Analysis & Data Transparency',
      radius: 'Market Radius',
      competitors: 'Mapped Competitors (OpenStreetMap)',
      userObs: 'User-Observed Local Inputs',
      seasonRisk: 'Seasonal / Supply-Chain Risk',
      s7: '7. Key Business Risks & SWOT Snapshot',
      s8: '14. Recommended Next Steps',
      steps: [
        'Visit 3–5 nearby shops or the local mandi to confirm real customer demand and prices.',
        'Arrange shop space, electricity/water, and check Udyam or FSSAI registration if applicable.',
        'Carry ID proof, address proof, bank passbook and this estimate to your bank/agency to confirm official eligibility & moratorium terms.',
        'Keep at least 2 months of operating expenses as working capital before launching.',
      ],
      disclaimerTitle: 'Important Disclaimer & Data Sources',
      disclaimer:
        'All revenue, profit, pricing and market figures are indicative estimates for planning only — they do NOT guarantee income, demand or government loan approval. Confirm official scheme terms and moratorium interest rules with your lending bank/channelizing agency.',
      tableQuarter: 'Quarter',
      tablePhase: 'Phase',
      tablePrincipal: 'Principal',
      tableInterest: 'Interest',
      tableInstallment: 'Installment',
      tableClosing: 'Remaining Balance',
      schedTitle: '8. Repayment Schedule Snapshot (First 12 Quarters)',
      months: 'months',
      years: 'years',
    },
    hi: {
      brand: 'व्यापार शक्ति (Vyapar Shakti)',
      sub: 'स्थानीय व्यवसाय सलाह एवं वित्तीय संरचना रिपोर्ट',
      reportId: 'रिपोर्ट आईडी',
      date: 'तारीख',
      s1: '1. व्यवसाय का परिचय',
      business: 'व्यवसाय',
      category: 'श्रेणी',
      location: 'स्थान',
      space: 'दुकान / जगह',
      spaceYes: 'उपलब्ध है',
      spaceNo: 'व्यवस्था करनी है',
      s2: '2. परियोजना का पैसा और संभावित लोन (90:10 मॉडल)',
      margin: 'मार्जिन मनी (अपनी जेब से लगाने वाली रकम)',
      projectCost: 'व्यवसाय शुरू करने में कुल खर्च',
      loanAmt: 'संभावित लोन राशि',
      scheme: 'उपयुक्त योजना',
      rate: 'वार्षिक ब्याज दर',
      tenure: 'लोन चुकाने की अवधि',
      moratorium: 'मोरेटोरियम (किस्त शुरू होने से पहले छूट)',
      s3: '3. किस्त और पुनर्भुगतान का सारांश',
      quarterlyEmi: 'अनुमानित तिमाही किस्त',
      moratInt: 'मोरेटोरियम अवधि का अनुमानित ब्याज',
      totalInt: 'कुल अनुमानित ब्याज',
      totalRepay: 'कुल अनुमानित भुगतान',
      quarters: 'किस्त की कुल तिमाहियाँ',
      s4: '4. बिक्री, खर्च और अनुमानित मुनाफा (अनुमान)',
      customers: 'रोज़ के अनुमानित ग्राहक',
      priceCost: 'औसत बिक्री दाम / सामान की लागत',
      monthlyRev: 'मासिक बिक्री (आमदनी)',
      monthlyExp: 'मासिक कुल खर्च',
      monthlyProfit: 'अनुमानित मासिक मुनाफा / घाटा',
      breakEven: 'ब्रेक-ईवन (न लाभ न हानि) ग्राहक/दिन',
      wc: 'कार्यशील पूंजी (रोज़ काम चलाने के लिए नकद पैसा)',
      s5: '5. तीन मांग स्थितियों की तुलना',
      s6: '6. स्थानीय बाजार विश्लेषण और डेटा स्रोत',
      radius: 'बाजार दायरा',
      competitors: 'ऑनलाइन नक्शे (OpenStreetMap) की दुकानें',
      userObs: 'उपयोगकर्ता द्वारा जोड़ी गई स्थानीय जानकारी',
      seasonRisk: 'मौसम / सप्लाई जोखिम',
      s7: '7. प्रमुख जोखिम और SWOT झलक',
      s8: '14. अगले ज़रूरी कदम',
      steps: [
        'अपने आसपास की 3–5 दुकानों या मंडी में जाकर वास्तविक मांग और दाम की पुष्टि करें।',
        'दुकान की जगह, बिजली-पानी और आवश्यकतानुसार उद्यम / FSSAI पंजीकरण की तैयारी करें।',
        'पहचान पत्र, बैंक पासबुक और इस अनुमान के साथ बैंक/एजेंसी से आधिकारिक पात्रता और मोरेटोरियम ब्याज नियम की पुष्टि करें।',
        'काम शुरू करने से पहले कम से कम 2 महीने के खर्च जितनी कार्यशील पूंजी सुरक्षित रखें।',
      ],
      disclaimerTitle: 'महत्वपूर्ण सूचना और डेटा स्रोत',
      disclaimer:
        'इस रिपोर्ट की सभी बिक्री, मुनाफा और बाजार जानकारी केवल योजना बनाने के लिए अनुमानित है। यह किसी आय या सरकारी लोन स्वीकृति की गारंटी नहीं है। अंतिम शर्तों और मोरेटोरियम ब्याज नियम की पुष्टि अपने बैंक से ज़रूर करें।',
      tableQuarter: 'तिमाही',
      tablePhase: 'चरण',
      tablePrincipal: 'मूलधन',
      tableInterest: 'ब्याज',
      tableInstallment: 'किस्त',
      tableClosing: 'बकाया लोन',
      schedTitle: '8. तिमाही किस्त विवरण (पहली 12 तिमाहियाँ)',
      months: 'महीने',
      years: 'वर्ष',
    },
    gu: {
      brand: 'વ્યાપાર શક્તિ (Vyapar Shakti)',
      sub: 'સ્થાનિક વ્યવસાય સલાહ અને નાણાકીય યોજના રિપોર્ટ',
      reportId: 'રિપોર્ટ આઈડી',
      date: 'તારીખ',
      s1: '1. વ્યવસાયનો પરિચય',
      business: 'વ્યવસાય',
      category: 'શ્રેણી',
      location: 'સ્થળ',
      space: 'દુકાન / જગ્યા',
      spaceYes: 'ઉપલબ્ધ છે',
      spaceNo: 'વ્યવસ્થા કરવાની છે',
      s2: '2. પ્રોજેક્ટ ખર્ચ અને સંભવિત લોન (90:10 મોડલ)',
      margin: 'માર્જિન મની (પોતાની પાસેથી રોકવાની રકમ)',
      projectCost: 'વ્યવસાય શરૂ કરવાનો કુલ ખર્ચ',
      loanAmt: 'સંભવિત લોન રકમ',
      scheme: 'યોગ્ય યોજના',
      rate: 'વાર્ષિક વ્યાજ દર',
      tenure: 'લોન ચૂકવવાની મુદત',
      moratorium: 'મોરેટોરિયમ (હપ્તા ભરવામાં મળતી છૂટ)',
      s3: '3. હપ્તા અને ચુકવણીનો સારાંશ',
      quarterlyEmi: 'અંદાજિત ત્રિમાસિક હપ્તો',
      moratInt: 'મોરેટોરિયમ સમયનું અંદાજિત વ્યાજ',
      totalInt: 'કુલ અંદાજિત વ્યાજ',
      totalRepay: 'કુલ અંદાજિત ચુકવણી',
      quarters: 'કુલ ત્રિમાસિક હપ્તા',
      s4: '4. વેચાણ, ખર્ચ અને અંદાજિત નફો (અંદાજ)',
      customers: 'રોજના અંદાજિત ગ્રાહકો',
      priceCost: 'સરેરાશ વેચાણ ભાવ / માલની કિંમત',
      monthlyRev: 'માસિક વેચાણ (આવક)',
      monthlyExp: 'માસિક કુલ ખર્ચ',
      monthlyProfit: 'અંદાજિત માસિક નફો / ખોટ',
      breakEven: 'બ્રેક-ઈવન (ન નફો ન ખોટ) ગ્રાહક/દિવસ',
      wc: 'કાર્યશીલ મૂડી (રોજ વ્યવસાય ચલાવવા જરૂરી પૈસા)',
      s5: '5. ત્રણ માંગ સ્થિતિની સરખામણી',
      s6: '6. સ્થાનિક બજાર વિશ્લેષણ અને ડેટા સ્ત્રોત',
      radius: 'બજાર વિસ્તાર',
      competitors: 'ઓનલાઈન નકશા (OpenStreetMap) ની દુકાનો',
      userObs: 'વપરાશકર્તા દ્વારા ઉમેરેલી સ્થાનિક માહિતી',
      seasonRisk: 'મોસમ / સપ્લાય જોખમ',
      s7: '7. મુખ્ય જોખમો અને SWOT સારાંશ',
      s8: '14. આગળના જરૂરી પગલાં',
      steps: [
        'તમારી આસપાસની 3–5 દુકાનો અથવા મંડીમાં જઈને સાચી માંગ અને ભાવની પુષ્ટિ કરો.',
        'દુકાનની જગ્યા, વીજળી-પાણી અને જરૂર મુજબ ઉદ્યમ / FSSAI નોંધણીની તૈયારી કરો.',
        'ઓળખપત્ર, બેંક પાસબુક અને આ અંદાજ સાથે બેંક/એજન્સી પાસેથી સત્તાવાર પાત્રતા અને મોરેટોરિયમ વ્યાજ નિયમની પુષ્ટિ કરો.',
        'કામ શરૂ કરતાં પહેલાં ઓછામાં ઓછા 2 મહિનાના ખર્ચ જેટલી કાર્યશીલ મૂડી રાખો.',
      ],
      disclaimerTitle: 'મહત્વની સૂચના અને ડેટા સ્ત્રોત',
      disclaimer:
        'આ રિપોર્ટના બધા વેચાણ, નફા અને બજારના આંકડા માત્ર આયોજન માટે અંદાજિત છે. તે કોઈ આવક કે સરકારી લોન મંજૂરીની ગેરંટી નથી. અંતિમ શરતો અને વ્યાજ નિયમોની પુષ્ટિ બેંક પાસેથી કરો.',
      tableQuarter: 'ત્રિમાસિક',
      tablePhase: 'તબક્કો',
      tablePrincipal: 'મૂળ રકમ',
      tableInterest: 'વ્યાજ',
      tableInstallment: 'હપ્તો',
      tableClosing: 'બાકી લોન',
      schedTitle: '8. ત્રિમાસિક હપ્તા પત્રક (પ્રથમ 12 ત્રિમાસિક)',
      months: 'મહિના',
      years: 'વર્ષ',
    },
  }[lang];

  const scheduleRows = (loan.schedule || []).slice(0, 12);
  const scenarios = feas.scenarios || [];

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #26332B;
      font-family: "Nirmala UI", "Noto Sans Devanagari", "Noto Sans Gujarati", "Segoe UI", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.5;
      background: #fff;
    }
    .header {
      background: #176B45;
      color: #FFF9EF;
      padding: 16px 20px;
      border-bottom: 5px solid #F4A340;
      border-radius: 10px 10px 0 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand { font-size: 20px; font-weight: 800; }
    .sub { font-size: 10.5px; color: #E5F2E9; margin-top: 2px; }
    .meta { text-align: right; font-size: 10px; color: #E5F2E9; }
    .section { margin-top: 12px; page-break-inside: avoid; }
    .sec-title {
      background: #E5F2E9;
      color: #176B45;
      padding: 6px 10px;
      border-radius: 6px;
      font-weight: 800;
      font-size: 12px;
      margin-bottom: 7px;
      border-left: 4px solid #176B45;
    }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
    .box {
      border: 1px solid #d5e2da;
      border-radius: 8px;
      padding: 7px 10px;
      background: #FAFAF6;
    }
    .box-accent { background: #FFF9EF; border-color: #F4A340; }
    .k { font-size: 9.5px; color: #526358; font-weight: 600; }
    .v { font-size: 13px; color: #176B45; font-weight: 800; margin-top: 1px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10px; }
    th { background: #176B45; color: #fff; padding: 5px 6px; text-align: left; }
    td { border-bottom: 1px solid #e2ebe5; padding: 4px 6px; }
    .num { text-align: right; }
    ul { margin: 4px 0 0 18px; padding: 0; }
    li { margin-bottom: 3px; }
    .disclaimer {
      margin-top: 14px;
      padding: 9px 12px;
      background: #FFF9EF;
      border: 1.5px solid #F4A340;
      border-radius: 8px;
      font-size: 9.5px;
      color: #6b4108;
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${esc(labels.brand)}</div>
      <div class="sub">${esc(labels.sub)}</div>
    </div>
    <div class="meta">
      <div>${esc(labels.reportId)}: ${esc(report.id)}</div>
      <div>${esc(labels.date)}: ${esc(new Date(report.createdAt).toLocaleDateString('en-IN'))}</div>
      ${report.isDemo ? '<div style="color:#FDE8C8;font-weight:700;">DEMO DATA</div>' : ''}
    </div>
  </div>

  <div class="section">
    <div class="sec-title">${esc(labels.s1)}</div>
    <div class="grid-2">
      <div class="box"><div class="k">${esc(labels.business)}</div><div class="v">${esc(pick(r?.overview?.businessTitle, lang, r?.overview?.businessTitleEn || report.title))}</div></div>
      <div class="box"><div class="k">${esc(labels.category)}</div><div class="v">${esc(pick(r?.overview?.category, lang, r?.overview?.categoryEn || 'MSME'))}</div></div>
      <div class="box"><div class="k">${esc(labels.location)}</div><div class="v">${esc(r?.overview?.locationName || '—')}</div></div>
      <div class="box"><div class="k">${esc(labels.space)}</div><div class="v">${r?.overview?.hasSpace ? esc(labels.spaceYes) : esc(labels.spaceNo)}</div></div>
    </div>
  </div>

  <div class="section">
    <div class="sec-title">${esc(labels.s2)}</div>
    <div class="grid-3">
      <div class="box box-accent"><div class="k">${esc(labels.margin)}</div><div class="v">${esc(formatINR(loan.effectiveMargin || loan.inputMargin || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.projectCost)}</div><div class="v">${esc(formatINR(loan.projectCost || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.loanAmt)}</div><div class="v">${esc(formatINR(loan.potentialLoan || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.scheme)}</div><div class="v" style="font-size:11px;">${esc(pick(loan.scheme?.name, lang, loan.scheme?.code || '—'))}</div></div>
      <div class="box"><div class="k">${esc(labels.rate)} / ${esc(labels.tenure)}</div><div class="v">${esc(loan.scheme?.annualInterestRate ?? 0)}% | ${esc(loan.scheme?.tenureYears ?? 0)} ${esc(labels.years)}</div></div>
      <div class="box"><div class="k">${esc(labels.moratorium)}</div><div class="v">${esc(loan.scheme?.moratoriumMonths ?? 0)} ${esc(labels.months)}</div></div>
    </div>
  </div>

  <div class="section">
    <div class="sec-title">${esc(labels.s3)}</div>
    <div class="grid-3">
      <div class="box"><div class="k">${esc(labels.quarterlyEmi)}</div><div class="v">${esc(formatINR(loan.quarterlyInstallment || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.moratInt)}</div><div class="v">${esc(formatINR(loan.moratoriumInterestEstimate || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.totalRepay)}</div><div class="v">${esc(formatINR(loan.totalRepayment || 0))}</div></div>
      ${
        loan.firstRepaymentDate
          ? `<div class="box" style="grid-column:span 3;"><div class="k">${esc(
              lang === 'gu' ? 'પ્રથમ હપ્તાની અંદાજિત તારીખ' : lang === 'hi' ? 'पहली किस्त की अनुमानित तिथि' : 'Estimated First Repayment Date (after moratorium)'
            )}</div><div class="v" style="font-size:11px;">${esc(loan.firstRepaymentDate)} (${esc(loan.repaymentQuarters || 0)} ${esc(labels.quarters)})</div></div>`
          : ''
      }
    </div>
  </div>

  <div class="section">
    <div class="sec-title">${esc(labels.s4)}</div>
    <div class="grid-3">
      <div class="box"><div class="k">${esc(labels.customers)}</div><div class="v">${esc(feas.normal?.dailyCustomers ?? 0)}</div></div>
      <div class="box"><div class="k">${esc(labels.monthlyRev)}</div><div class="v">${esc(formatINR(feas.normal?.monthlyRevenue || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.monthlyExp)}</div><div class="v">${esc(formatINR(feas.normal?.monthlyTotalExpenses || 0))}</div></div>
      <div class="box box-accent"><div class="k">${esc(labels.monthlyProfit)}</div><div class="v" style="color:${feas.normal?.isProfitable ? '#176B45' : '#b91c1c'};">${esc(formatINR(feas.normal?.monthlyOperatingProfit || 0))}</div></div>
      <div class="box"><div class="k">${esc(labels.breakEven)}</div><div class="v">${esc(feas.breakEvenCustomersPerDay ?? '—')}</div></div>
      <div class="box box-accent"><div class="k">${esc(labels.wc)}</div><div class="v">${esc(formatINR(feas.recommendedWorkingCapital || 0))}</div></div>
    </div>
  </div>

  ${
    scenarios.length
      ? `<div class="section">
    <div class="sec-title">${esc(labels.s5)}</div>
    <div class="grid-3">
      ${scenarios
        .map(
          (s: any) =>
            `<div class="box"><div class="k">${esc(pick(s.label, lang, s.id))}</div><div class="v" style="color:${s.isProfitable ? '#176B45' : '#b91c1c'};">${esc(formatINR(s.monthlyOperatingProfit || 0))}</div><div class="k">${esc(labels.monthlyRev)}: ${esc(formatINR(s.monthlyRevenue || 0))}</div></div>`
        )
        .join('')}
    </div>
  </div>`
      : ''
  }

  <div class="section">
    <div class="sec-title">${esc(labels.s6)}</div>
    <div class="box">
      <div><b>${esc(labels.radius)}:</b> ${esc(market.radiusKm || 7)} km | <b>${esc(labels.competitors)}:</b> ${esc(
        market.competitorsData?.status === 'LIVE_OSM_DATA'
          ? (market.competitorsData?.competitors || []).length
          : 'N/A (Offline / Manual Survey Required)'
      )}</div>
      ${
        market?.demographics
          ? `<div><b>Census 2011 Baseline:</b> ~${esc(Number(market.demographics.estimatedHouseholdsInRadius || 0).toLocaleString('en-IN'))} est. households | Density: ${esc(market.demographics.densityPerSqKm)}/sq km | Competitor Ratio: ${esc(market.demographics.competitorDensityPer10k)} / 10,000 (${esc(market.demographics.competitorDensityLevel)})</div>`
          : ''
      }
      ${
        market?.pricingBenchmark?.economyPrice
          ? `<div><b>Regional Pricing (${esc(market.pricingBenchmark.purchasingPowerTier)}, ${esc(market.pricingBenchmark.pricingMultiplier)}x):</b> Economy ${esc(formatINR(market.pricingBenchmark.economyPrice))} | Optimal ${esc(formatINR(market.pricingBenchmark.indicativeSellingPrice))} | Value-Add ${esc(formatINR(market.pricingBenchmark.valueAddPrice))} | Est. Monthly Market Value: ${esc(formatINR(market.pricingBenchmark.estimatedMonthlyLocalMarketValue || 0))}</div>`
          : ''
      }
      ${
        (r?.overview?.manualCompetitors || []).length > 0
          ? `<div><b>User-Added Local Competitors:</b> ${esc(
              (r.overview.manualCompetitors as any[]).map((c) => `${c.name} (${c.distanceKm} km)`).join(', ')
            )}</div>`
          : ''
      }
      ${
        r?.overview?.observedHouseholds
          ? `<div><b>${esc(labels.userObs)}:</b> Households: ${esc(r.overview.observedHouseholds)}</div>`
          : ''
      }
      ${
        market?.singleBuyerDependencyRisk
          ? `<div><b>Single-Buyer Risk:</b> ${esc(pick(market.singleBuyerDependencyRisk, lang))}</div>`
          : ''
      }
      <div><b>${esc(labels.seasonRisk)}:</b> ${esc(pick(market.seasonalAndSupplyRisks, lang, '—'))}</div>
      ${
        market?.scaGuidance
          ? `<div style="margin-top:4px;"><b>Where to Apply (SCA / CA):</b> ${esc(market.scaGuidance.agencies)}</div>`
          : ''
      }
    </div>
  </div>

  ${
    market?.detailedSwot
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '7. સ્થાન અને બજેટ આધારિત SWOT વિશ્લેષણ' : lang === 'hi' ? '7. स्थान व बजट आधारित विस्तृत SWOT विश्लेषण' : '7. Location & Budget-Specific Detailed SWOT Analysis')}</div>
    <div class="grid-2">
      ${(['strengths', 'weaknesses', 'opportunities', 'threats'] as const)
        .map((qKey) => {
          const heading =
            qKey === 'strengths'
              ? lang === 'gu' ? 'શક્તિ (Strengths)' : lang === 'hi' ? 'ताकत (Strengths)' : 'Strengths'
              : qKey === 'weaknesses'
              ? lang === 'gu' ? 'નબળાઈ (Weaknesses)' : lang === 'hi' ? 'कमजोरी (Weaknesses)' : 'Weaknesses'
              : qKey === 'opportunities'
              ? lang === 'gu' ? 'તકો (Opportunities)' : lang === 'hi' ? 'अवसर (Opportunities)' : 'Opportunities'
              : lang === 'gu' ? 'જોખમો (Threats)' : lang === 'hi' ? 'खतरे (Threats)' : 'Threats';
          const items = (market.detailedSwot[qKey] || []) as any[];
          return `<div class="box">
            <div style="font-weight:800;color:#176B45;margin-bottom:4px;">${esc(heading)}</div>
            ${items
              .map(
                (it) => `<div style="margin-bottom:5px;font-size:9px;line-height:1.35;">
                  <b>• ${esc(pick(it.title, lang))}</b> <span style="color:#666;">[${esc(it.confidence || 'MEDIUM')}]</span><br/>
                  ${esc(pick(it.explanation, lang))}<br/>
                  <span style="color:#176B45;"><i>${esc(lang === 'gu' ? 'પગલું:' : lang === 'hi' ? 'उपाय:' : 'Action:')}</i> ${esc(pick(it.action, lang))}</span>
                </div>`
              )
              .join('')}
          </div>`;
        })
        .join('')}
    </div>
  </div>`
      : market?.swot
      ? `<div class="section">
    <div class="sec-title">${esc(labels.s7)}</div>
    <div class="grid-2">
      <div class="box"><b>S:</b> ${esc(pick(market.swot.strengths?.[0], lang))}<br/><b>W:</b> ${esc(pick(market.swot.weaknesses?.[0], lang))}</div>
      <div class="box"><b>O:</b> ${esc(pick(market.swot.opportunities?.[0], lang))}<br/><b>T:</b> ${esc(pick(market.swot.threats?.[0], lang))}</div>
    </div>
  </div>`
      : ''
  }

  ${
    (market?.threatAssessment || []).length > 0
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '8. સ્થાનિક જોખમ મૂલ્યાંકન અને ઉપાય (9 પરિબળો)' : lang === 'hi' ? '8. स्थानीय जोखिम मूल्यांकन व उपाय (9 बिंदु)' : '8. Local Threat Assessment & Mitigation (9 Dimensions)')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'જોખમ' : lang === 'hi' ? 'जोखिम' : 'Risk Area')}</th>
          <th>${esc(lang === 'gu' ? 'સ્તર' : lang === 'hi' ? 'स्तर' : 'Level')}</th>
          <th>${esc(lang === 'gu' ? 'સમજૂતી' : lang === 'hi' ? 'विवरण' : 'Explanation')}</th>
          <th>${esc(lang === 'gu' ? 'ઘટાડવાના ઉપાય' : lang === 'hi' ? 'बचाव का उपाय' : 'Mitigation')}</th>
        </tr>
      </thead>
      <tbody>
        ${(market.threatAssessment as any[])
          .map(
            (t) => `<tr>
              <td><b>${esc(pick(t.label, lang))}</b></td>
              <td style="font-weight:800;color:${t.level === 'HIGH' ? '#b91c1c' : t.level === 'MEDIUM' ? '#b45309' : '#176B45'};">${esc(t.level)}</td>
              <td>${esc(pick(t.explanation, lang))}</td>
              <td>${esc(pick(t.mitigation, lang))}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    (r?.overview?.selectedEquipment || []).filter((e: any) => e.selected).length > 0
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? 'જરૂરી સાધનો અને સેટઅપ યાદી' : lang === 'hi' ? 'आवश्यक उपकरण एवं सेटअप सूची' : 'Required Equipment & Setup Estimate')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'સાધન' : lang === 'hi' ? 'उपकरण' : 'Item')}</th>
          <th>${esc(lang === 'gu' ? 'પ્રકાર' : lang === 'hi' ? 'प्रकार' : 'Type')}</th>
          <th>${esc(lang === 'gu' ? 'ઉપયોગ' : lang === 'hi' ? 'उपयोग' : 'Purpose')}</th>
          <th class="num">${esc(lang === 'gu' ? 'અંદાજિત ખર્ચ' : lang === 'hi' ? 'अनुमानित लागत' : 'Est. Cost')}</th>
        </tr>
      </thead>
      <tbody>
        ${(r.overview.selectedEquipment as any[])
          .filter((e) => e.selected)
          .map(
            (e) => `<tr>
              <td><b>${esc(pick(e.name, lang))}</b></td>
              <td>${esc(e.essential ? (lang === 'gu' ? 'જરૂરી' : lang === 'hi' ? 'ज़रूरी' : 'Essential') : (lang === 'gu' ? 'વૈકલ્પિક' : lang === 'hi' ? 'वैकल्पिक' : 'Optional'))}</td>
              <td>${esc(pick(e.purpose, lang))}</td>
              <td class="num">${esc(formatINR(e.cost))}</td>
            </tr>`
          )
          .join('')}
        <tr><td colspan="3"><b>${esc(lang === 'gu' ? 'કુલ સાધનોનો અંદાજિત ખર્ચ' : lang === 'hi' ? 'कुल उपकरण अनुमान' : 'Total Selected Equipment Cost')}</b></td><td class="num"><b>${esc(formatINR((r.overview.selectedEquipment as any[]).filter((e) => e.selected).reduce((s, e) => s + Number(e.cost || 0), 0)))}</b></td></tr>
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    scheduleRows.length
      ? `<div class="section">
    <div class="sec-title">${esc(labels.schedTitle)}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(labels.tableQuarter)}</th>
          <th>${esc(labels.tablePhase)}</th>
          <th class="num">${esc(labels.tablePrincipal)}</th>
          <th class="num">${esc(labels.tableInterest)}</th>
          <th class="num">${esc(labels.tableInstallment)}</th>
          <th class="num">${esc(labels.tableClosing)}</th>
        </tr>
      </thead>
      <tbody>
        ${scheduleRows
          .map(
            (row: any) => `<tr>
              <td>${esc(row.label)} (${esc(row.monthRange)})</td>
              <td>${esc(row.phase)}</td>
              <td class="num">${esc(formatINR(row.principalDue))}</td>
              <td class="num">${esc(formatINR(row.interestDue))}</td>
              <td class="num"><b>${esc(formatINR(row.installmentAmount))}</b></td>
              <td class="num">${esc(formatINR(row.closingBalance))}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    market?.opportunityAnalysis || market?.customerSegmentation || pricing?.marketSize || roadmap?.decisionSummary
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '9. બજાર તક સ્કોર, ગ્રાહક વર્ગીકરણ અને નિર્ણય સારાંશ' : lang === 'hi' ? '9. अवसर स्कोर, ग्राहक विभाजन व निर्णय सारांश' : '9. Opportunity Score, Market Size & Decision Summary')}</div>
    <div class="grid-3">
      ${
        market?.opportunityAnalysis
          ? `<div class="box"><div class="k">${esc(lang === 'gu' ? 'તક સ્કોર' : lang === 'hi' ? 'अवसर स्कोर' : 'Opportunity Score')}</div><div class="v">${esc(market.opportunityAnalysis.scoreOutOf100)}/100</div><div class="k">${esc(lang === 'gu' ? 'વિશ્વસનીયતા' : lang === 'hi' ? 'विश्वसनीयता' : 'Confidence')}: ${esc(market.opportunityAnalysis.confidenceLevel)}</div></div>`
          : ''
      }
      ${
        market?.customerSegmentation
          ? `<div class="box"><div class="k">${esc(lang === 'gu' ? 'અંદાજિત ગ્રાહકો' : lang === 'hi' ? 'संभावित ग्राहक (अनुमान)' : 'Potential Customers (Est.)')}</div><div class="v">~${esc(Number(market.customerSegmentation.totalPotentialCustomers || 0).toLocaleString('en-IN'))}</div></div>`
          : ''
      }
      ${
        pricing?.marketSize
          ? `<div class="box box-accent"><div class="k">TAM / SAM / Initial (mo)</div><div class="v" style="font-size:10.5px;">${esc(formatINR(pricing.marketSize.totalAddressableMarketMonthly))} / ${esc(formatINR(pricing.marketSize.serviceableMarketMonthly))} / ${esc(formatINR(pricing.marketSize.estimatedMonthlySalesOpportunity))}</div></div>`
          : ''
      }
    </div>
    ${
      roadmap?.decisionSummary
        ? `<div class="box" style="margin-top:7px;">
      <b>${esc(lang === 'gu' ? 'નિર્ણય:' : lang === 'hi' ? 'निर्णय:' : 'Decision:')} ${esc(roadmap.decisionStatus || '')}</b> — ${esc(pick(roadmap.decisionSummary, lang))}
      ${
        (roadmap.warnings || []).length > 0
          ? `<ul>${roadmap.warnings.slice(0, 8).map((w: any) => `<li>${esc(pick(w, lang))}</li>`).join('')}</ul>`
          : ''
      }
    </div>`
        : ''
    }
  </div>`
      : ''
  }

  ${
    roadmap?.summary
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '10. સંપૂર્ણ 17-મુદ્દા નાણાકીય રોડમેપ' : lang === 'hi' ? '10. संपूर्ण 17-बिंदु वित्तीय रोडमैप' : '10. Complete 17-Item Financial Roadmap')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'વિગત' : lang === 'hi' ? 'विवरण' : 'Metric')}</th>
          <th class="num">${esc(lang === 'gu' ? 'રકમ / મૂલ્ય' : lang === 'hi' ? 'राशि / मान' : 'Amount / Value')}</th>
          <th>${esc(lang === 'gu' ? 'વિગત' : lang === 'hi' ? 'विवरण' : 'Metric')}</th>
          <th class="num">${esc(lang === 'gu' ? 'રકમ / મૂલ્ય' : lang === 'hi' ? 'राशि / मान' : 'Amount / Value')}</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>${esc(lang === 'gu' ? 'પ્રોજેક્ટ ખર્ચ' : lang === 'hi' ? 'परियोजना लागत' : 'Project Cost')}</td><td class="num">${esc(formatINR(roadmap.summary.projectCost))}</td><td>${esc(lang === 'gu' ? 'ઉપલબ્ધ મૂડી' : lang === 'hi' ? 'उपलब्ध पूंजी' : 'Available Capital')}</td><td class="num">${esc(formatINR(roadmap.summary.availableCapital))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'સંભવિત લોન' : lang === 'hi' ? 'संभावित लोन' : 'Potential Loan')}</td><td class="num">${esc(formatINR(roadmap.summary.potentialLoan))}</td><td>${esc(lang === 'gu' ? 'પોતાનું યોગદાન' : lang === 'hi' ? 'स्वयं योगदान' : 'Own Contribution')}</td><td class="num">${esc(formatINR(roadmap.summary.ownContribution))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'સાધનોનો ખર્ચ' : lang === 'hi' ? 'उपकरण खर्च' : 'Equipment Cost')}</td><td class="num">${esc(formatINR(roadmap.summary.equipmentCost))}</td><td>${esc(lang === 'gu' ? 'ભાડા ડિપોઝિટ' : lang === 'hi' ? 'किराया डिपॉज़िट' : 'Rent Deposit')}</td><td class="num">${esc(formatINR(roadmap.summary.rentDeposit))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'શરૂઆતી માલ' : lang === 'hi' ? 'शुरुआती स्टॉक' : 'Initial Stock')}</td><td class="num">${esc(formatINR(roadmap.summary.initialStock))}</td><td>${esc(lang === 'gu' ? 'કાર્યશીલ મૂડી' : lang === 'hi' ? 'कार्यशील पूंजी' : 'Working Capital')}</td><td class="num">${esc(formatINR(roadmap.summary.workingCapital))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'માસિક વેચાણ' : lang === 'hi' ? 'मासिक बिक्री' : 'Monthly Sales')}</td><td class="num">${esc(formatINR(roadmap.summary.monthlySales))}</td><td>${esc(lang === 'gu' ? 'માસિક ખર્ચ' : lang === 'hi' ? 'मासिक खर्च' : 'Monthly Operating Exp.')}</td><td class="num">${esc(formatINR(roadmap.summary.monthlyOperatingExpenses))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'કુલ નફો (Gross)' : lang === 'hi' ? 'सकल लाभ (Gross)' : 'Gross Profit')}</td><td class="num">${esc(formatINR(roadmap.summary.grossProfit))}</td><td>${esc(lang === 'gu' ? 'સંચાલન નફો' : lang === 'hi' ? 'परिचालन लाभ' : 'Operating Profit')}</td><td class="num">${esc(formatINR(roadmap.summary.operatingProfit))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'બ્રેક-ઈવન ગ્રાહક/દિવસ' : lang === 'hi' ? 'ब्रेक-ईवन ग्राहक/दिन' : 'Break-Even / Day')}</td><td class="num">${esc(roadmap.summary.breakEvenCustomersPerDay ?? '—')}</td><td>${esc(lang === 'gu' ? 'ત્રિમાસિક હપ્તો' : lang === 'hi' ? 'तिमाही किस्त' : 'Quarterly Installment')}</td><td class="num">${esc(formatINR(roadmap.summary.quarterlyInstallment))}</td></tr>
        <tr><td>${esc(lang === 'gu' ? 'મોરેટોરિયમ વ્યાજ' : lang === 'hi' ? 'मोरेटोरियम ब्याज' : 'Moratorium Interest')}</td><td class="num">${esc(formatINR(roadmap.summary.moratoriumInterest))}</td><td>${esc(lang === 'gu' ? 'હપ્તા પછી બચત' : lang === 'hi' ? 'किस्त बाद बचत' : 'Cash Flow After EMI')}</td><td class="num">${esc(formatINR(roadmap.summary.monthlyCashFlowAfterEmi))}</td></tr>
        <tr><td colspan="3"><b>${esc(lang === 'gu' ? 'હાથ પર રોકડ બેલેન્સ (Cash Reserve)' : lang === 'hi' ? 'हाथ में नकद सुरक्षित राशि (Cash Reserve)' : 'Initial Cash Reserve')}</b></td><td class="num"><b>${esc(formatINR(roadmap.summary.cashReserve))}</b></td></tr>
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    (r?.overview?.manualCompetitors || []).length > 0 || (market?.competitorsData?.competitors || []).length > 0
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '11. હરીફ સરખામણી કોષ્ટક' : lang === 'hi' ? '11. प्रतिस्पर्धी तुलना तालिका' : '11. Competitor Comparison Table')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'વ્યવસાય' : lang === 'hi' ? 'व्यवसाय' : 'Business')}</th>
          <th class="num">${esc(lang === 'gu' ? 'અંતર' : lang === 'hi' ? 'दूरी' : 'Distance')}</th>
          <th>${esc(lang === 'gu' ? 'વસ્તુઓ' : lang === 'hi' ? 'उत्पाद' : 'Products / Category')}</th>
          <th class="num">${esc(lang === 'gu' ? 'ભાવ' : lang === 'hi' ? 'दाम' : 'Price')}</th>
          <th>${esc(lang === 'gu' ? 'સ્થિતિ' : lang === 'hi' ? 'स्थिति' : 'Verification')}</th>
        </tr>
      </thead>
      <tbody>
        ${((r?.overview?.manualCompetitors || []) as any[])
          .slice(0, 6)
          .map(
            (mc) => `<tr>
              <td>${esc(mc.name)}</td>
              <td class="num">${esc(mc.distanceKm)} km</td>
              <td>${esc(mc.products || '—')}${mc.delivery ? ' (Delivery)' : ''}</td>
              <td class="num">${mc.sellingPrice ? esc(`₹${mc.sellingPrice}`) : '—'}</td>
              <td>${esc(mc.verificationStatus || 'USER_VERIFIED')}</td>
            </tr>`
          )
          .join('')}
        ${((market?.competitorsData?.competitors || []) as any[])
          .slice(0, 6)
          .map(
            (c) => `<tr>
              <td>${esc(c.name)}</td>
              <td class="num">${esc(c.distanceKm)} km</td>
              <td>${esc(c.category || 'Mapped shop')}</td>
              <td class="num">—</td>
              <td>MAPPED (OSM)</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    (pricing?.observedPrices || []).length > 0
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '12. નોંધાયેલ સ્થાનિક / મંડી ભાવ' : lang === 'hi' ? '12. दर्ज स्थानीय / मंडी मूल्य' : '12. Observed Local & AGMARKNET Prices')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'વસ્તુ' : lang === 'hi' ? 'उत्पाद' : 'Product')}</th>
          <th>${esc(lang === 'gu' ? 'એકમ' : lang === 'hi' ? 'इकाई' : 'Unit')}</th>
          <th class="num">${esc(lang === 'gu' ? 'સરેરાશ ભાવ' : lang === 'hi' ? 'औसत दाम' : 'Avg / Modal')}</th>
          <th>${esc(lang === 'gu' ? 'સ્ત્રોત' : lang === 'hi' ? 'स्रोत' : 'Source')}</th>
          <th>${esc(lang === 'gu' ? 'પ્રકાર' : lang === 'hi' ? 'प्रकार' : 'Type')}</th>
        </tr>
      </thead>
      <tbody>
        ${(pricing.observedPrices as any[])
          .slice(0, 8)
          .map(
            (p) => `<tr>
              <td>${esc(p.productName)}</td>
              <td>${esc(p.unit)}</td>
              <td class="num">${esc(formatINR(p.avgPrice))}</td>
              <td>${esc(p.source)} (${esc(p.date)})</td>
              <td>${esc(p.priceType)}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    (market?.sourceAttribution || []).length > 0
      ? `<div class="section">
    <div class="sec-title">${esc(lang === 'gu' ? '13. ડેટા સ્ત્રોત અને વિશ્વસનીયતા' : lang === 'hi' ? '13. डेटा स्रोत एवं विश्वसनीयता' : '13. Data Provenance & Reliability')}</div>
    <table>
      <thead>
        <tr>
          <th>${esc(lang === 'gu' ? 'સ્ત્રોત' : lang === 'hi' ? 'स्रोत' : 'Source')}</th>
          <th>${esc(lang === 'gu' ? 'વિગત' : lang === 'hi' ? 'विवरण' : 'Detail')}</th>
          <th>${esc(lang === 'gu' ? 'વિશ્વસનીયતા' : lang === 'hi' ? 'विश्वसनीयता' : 'Confidence')}</th>
        </tr>
      </thead>
      <tbody>
        ${(market.sourceAttribution as any[])
          .map(
            (s) => `<tr>
              <td><b>${esc(s.label)}</b></td>
              <td>${esc(s.detail)}</td>
              <td>${esc(s.confidence || 'ESTIMATED')}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  <div class="section">
    <div class="sec-title">${esc(labels.s8)}</div>
    <ul>${labels.steps.map((st) => `<li>${esc(st)}</li>`).join('')}</ul>
  </div>

  <div class="disclaimer">
    <b>${esc(labels.disclaimerTitle)}:</b> ${esc(labels.disclaimer)}
  </div>
</body>
</html>`;
}

async function renderWithHeadlessBrowser(html: string): Promise<Buffer | null> {
  const browserPath = findHeadlessBrowser();
  if (!browserPath) return null;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vyapar-shakti-pdf-'));
  const htmlFile = path.join(tmpDir, 'report.html');
  const pdfFile = path.join(tmpDir, 'report.pdf');

  try {
    fs.writeFileSync(htmlFile, html, 'utf-8');
    const fileUrl = `file:///${htmlFile.replace(/\\/g, '/')}`;
    await execFileAsync(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfFile}`,
        fileUrl,
      ],
      { timeout: 20000 }
    );
    if (fs.existsSync(pdfFile)) {
      const buf = fs.readFileSync(pdfFile);
      if (buf.length > 500) return buf;
    }
    return null;
  } catch {
    return null;
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }
}

function renderFallbackPdfKit(report: ReportRecord): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 46, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const r = report.reportData as Record<string, any>;
    const loan = r?.loan || {};
    const feas = r?.feasibility || {};

    doc.rect(0, 0, doc.page.width, 80).fill('#176B45');
    doc.fillColor('#FFF9EF').fontSize(22).font('Helvetica-Bold').text('VYAPAR SHAKTI', 46, 22);
    doc.fontSize(10).font('Helvetica').fillColor('#E5F2E9').text('Hyper-Local Business Advisory & Financial Structuring Report', 46, 48);
    doc.rect(0, 80, doc.page.width, 5).fill('#F4A340');

    doc.fillColor('#26332B').fontSize(14).font('Helvetica-Bold').text(r?.overview?.businessTitleEn || report.title, 46, 104);
    doc.fontSize(9.5).font('Helvetica').text(`Project Cost: ${formatINR(loan.projectCost || 0)} | Margin: ${formatINR(loan.effectiveMargin || 0)} | Potential Loan: ${formatINR(loan.potentialLoan || 0)}`);
    doc.text(`Scheme: ${loan.scheme?.name?.en || '—'} | Rate: ${loan.scheme?.annualInterestRate ?? 0}% p.a. | Tenure: ${loan.scheme?.tenureYears ?? 0} yrs | Moratorium: ${loan.scheme?.moratoriumMonths ?? 0} mo`);
    doc.text(`Quarterly EMI: ${formatINR(loan.quarterlyInstallment || 0)} | Total Repayment: ${formatINR(loan.totalRepayment || 0)}`);
    doc.moveDown();
    doc.text(`Monthly Revenue: ${formatINR(feas.normal?.monthlyRevenue || 0)} | Opex: ${formatINR(feas.normal?.monthlyTotalExpenses || 0)} | Profit/Loss: ${formatINR(feas.normal?.monthlyOperatingProfit || 0)}`);
    doc.text(`Break-even Customers/Day: ${feas.breakEvenCustomersPerDay ?? 'N/A'} | Working Capital: ${formatINR(feas.recommendedWorkingCapital || 0)}`);
    doc.moveDown();
    doc.fontSize(8.5).text('Disclaimer: Indicative estimates only. Not a guarantee of income or government loan approval. Confirm official rules with your lending bank.');
    doc.end();
  });
}

export async function generateReportPdfBuffer(report: ReportRecord): Promise<Buffer> {
  // Primary: Headless Edge/Chrome produces perfectly shaped native English, Hindi & Gujarati PDFs!
  const html = buildLocalizedReportHtml(report);
  const browserPdf = await renderWithHeadlessBrowser(html);
  if (browserPdf) return browserPdf;

  // Fallback: PDFKit structured PDF when no Chromium/Edge binary exists
  return renderFallbackPdfKit(report);
}
