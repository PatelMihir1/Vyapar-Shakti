import { describe, it, expect } from 'vitest';
import { buildGramSathiFeasibility, generateGramSathiReply } from './gramsathiEngine.js';

describe('GramSathi AI Multilingual Advisor Engine', () => {
  it('understands budget queries in English, Hindi, and Gujarati and calculates exact loan rules', () => {
    const en = generateGramSathiReply('I have ₹50,000. Which business can I start in my village?', 'en');
    const hi = generateGramSathiReply('मेरे पास ₹50,000 हैं। गाँव में कौन सा व्यवसाय शुरू करूँ?', 'hi');
    const gu = generateGramSathiReply('મારી પાસે ₹50,000 છે. હું મારા ગામમાં કયો વ્યવસાય શરૂ કરી શકું?', 'gu');

    for (const res of [en, hi, gu]) {
      expect(res.source).toBe('gramsathi_ai');
      expect(res.model).toBe('GramSathi AI');
      expect(res.reply).toContain('₹5,00,000');
      expect(res.reply).toContain('₹4,50,000');
      expect(res.understood.margin).toBe(50000);
      expect(res.suggestedFollowUps.length).toBe(2);
      expect(res.speechText.length).toBeGreaterThan(20);
    }
  });

  it('diagnoses real-world business problems directly before giving generic numbers', () => {
    const lowSales = generateGramSathiReply('My shop has low sales and no buyers coming', 'en');
    expect(lowSales.intent).toBe('problem_diagnosis');
    expect(lowSales.understood.problemFocus).toBe('low_sales');

    const udhaar = generateGramSathiReply('ग्राहक उधारी पर पैसा अटका देते हैं', 'hi');
    expect(udhaar.intent).toBe('problem_diagnosis');
    expect(udhaar.understood.problemFocus).toBe('udhaar_credit');

    const power = generateGramSathiReply('વીજળી કાપથી દૂધ બગડી જાય છે', 'gu');
    expect(power.intent).toBe('problem_diagnosis');
    expect(power.understood.problemFocus).toBe('power_spoilage');
  });

  it('compares Micro Finance and Term Loan accurately', () => {
    const res = generateGramSathiReply('What is the difference between Micro Finance and Term Loan?', 'en');
    expect(res.intent).toBe('scheme_comparison');
    expect(res.reply).toContain('6.5%');
    expect(res.reply).toContain('8%');
    expect(res.reply).toContain('1.25');
    expect(res.reply).toContain('45');
  });

  it('handles exact ₹1.40L boundary and multi-intent questions', () => {
    const boundary = generateGramSathiReply('What happens at 1.4 lakh boundary?', 'en');
    expect(boundary.intent).toBe('scheme_boundary');
    expect(boundary.reply).toContain('₹1,25,000');
    expect(boundary.reply).toContain('₹1,26,000');

    const multi = generateGramSathiReply('I have ₹50,000 for dairy — tell me EMI, risks and roadmap', 'en');
    expect(multi.intent).toBe('multi_intent');
    expect(multi.reply).toContain('EMI');
    expect(multi.reply).toContain('Risk');
    expect(multi.reply).toContain('1.');
  });

  it('recovers budget from conversation history and asks clarifying questions when vague', () => {
    const mem = generateGramSathiReply('What is my quarterly EMI?', 'en', [
      { role: 'user', content: 'I have 1 lakh rupees saved' },
    ]);
    expect(mem.understood.marginSource).toBe('history');
    expect(mem.reply).toContain('₹9,00,000');

    const vague = generateGramSathiReply('Help me please', 'en');
    expect(vague.intent).toBe('clarify');
    expect(vague.reply).toContain('1.');
  });

  it('generates full 6-part GramSathi feasibility report and 5-step roadmap', () => {
    const full = buildGramSathiFeasibility('Anand, Gujarat', 'dairy', 100000, 'gu');
    expect(full.loan.projectCost).toBe(1000000);
    expect(full.loan.potentialLoan).toBe(900000);
    expect(full.report.roadmap.length).toBeGreaterThanOrEqual(4);
    expect(full.report.opportunities.length).toBeGreaterThanOrEqual(2);
    expect(full.capitalSplit.fixedAssetsPct + full.capitalSplit.workingCapitalPct + full.capitalSplit.emergencyReservePct + full.capitalSplit.setupLicensePct).toBe(100);
  });

  it('answers offline TF-IDF semantic Q&A topics in EN, HI, and GU (GramSathi AI v3)', () => {
    const collateral = generateGramSathiReply('Do I need collateral or guarantee?', 'en');
    expect(collateral.intent).toBe('offline_qa');
    expect(collateral.understood.problemFocus).toBe('collateral_guarantee');

    const shg = generateGramSathiReply('महिला और सखी मंडल के लिए क्या लाभ है?', 'hi');
    expect(shg.intent).toBe('offline_qa');
    expect(shg.understood.problemFocus).toBe('women_shg_benefit');

    const fssai = generateGramSathiReply('FSSAI ફૂડ લાયસન્સ કેવી રીતે લેવું?', 'gu');
    expect(fssai.intent).toBe('offline_qa');
    expect(fssai.understood.problemFocus).toBe('fssai_license_food');
  });
});
