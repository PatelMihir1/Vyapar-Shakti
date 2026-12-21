import { Language, LocalizedText } from '../types';

export const lt = (obj: LocalizedText | undefined | null, lang: Language): string => {
  if (!obj) return '';
  return obj[lang] || obj.en || obj.hi || obj.gu || '';
};

export const formatINR = (amount: number | undefined | null): string => {
  const n = Number(amount) || 0;
  return '₹' + Math.round(n).toLocaleString('en-IN');
};

export const demandLabel = (level: string, lang: Language): string => {
  if (level === 'HIGH') return lang === 'hi' ? 'अधिक' : lang === 'gu' ? 'વધુ' : 'High';
  if (level === 'LOW') return lang === 'hi' ? 'कम' : lang === 'gu' ? 'ઓછી' : 'Low';
  return lang === 'hi' ? 'मध्यम' : lang === 'gu' ? 'મધ્યમ' : 'Medium';
};

export const phaseLabel = (phase: string, lang: Language): string => {
  if (phase === 'MORATORIUM') return lang === 'hi' ? 'छूट अवधि' : lang === 'gu' ? 'છૂટ સમયગાળો' : 'Moratorium';
  return lang === 'hi' ? 'किस्त चरण' : lang === 'gu' ? 'હપ્તા તબક્કો' : 'Repayment';
};

export const FINANCIAL_GLOSSARY = {
  marginMoney: {
    term: {
      hi: 'मार्जिन मनी (स्वयं का योगदान)',
      gu: 'માર્જિન મની (પોતાનું યોગદાન)',
      en: 'Margin Money (Your Contribution)',
    },
    meaning: {
      hi: 'आपको अपनी जेब से लगाने वाली रकम।',
      gu: 'તમારે પોતાની પાસેથી રોકવાની રકમ.',
      en: 'The amount you invest from your own savings.',
    },
  },
  workingCapital: {
    term: {
      hi: 'कार्यशील पूंजी',
      gu: 'કાર્યશીલ મૂડી',
      en: 'Working Capital',
    },
    meaning: {
      hi: 'रोज़ व्यवसाय चलाने के लिए जरूरी पैसे (किराया, बिजली, कच्चा माल)।',
      gu: 'રોજ વ્યવસાય ચલાવવા માટે જરૂરી પૈસા (ભાડું, વીજળી, માલ ખરીદી).',
      en: 'Cash kept ready to run daily business expenses smoothly.',
    },
  },
  moratorium: {
    term: {
      hi: 'मोरेटोरियम अवधि',
      gu: 'મોરેટોરિયમ સમયગાળો',
      en: 'Moratorium Period',
    },
    meaning: {
      hi: 'शुरुआत में मिलने वाली भुगतान की छूट की अवधि (ब्याज का नियम बैंक से जांचें)।',
      gu: 'શરૂઆતમાં હપ્તા ભરવામાં મળતી છૂટનો સમયગાળો (વ્યાજનો નિયમ બેંક પાસેથી ચકાસો).',
      en: 'Initial grace period before principal loan installments begin (confirm interest rules with your bank).',
    },
  },
  projectCost: {
    term: {
      hi: 'कुल परियोजना लागत',
      gu: 'કુલ પ્રોજેક્ટ ખર્ચ',
      en: 'Total Project Cost',
    },
    meaning: {
      hi: 'व्यवसाय शुरू करने में कुल खर्च।',
      gu: 'વ્યવસાય શરૂ કરવાનો કુલ ખર્ચ.',
      en: 'Total money needed to set up and start the business.',
    },
  },
  monthlyProfit: {
    term: {
      hi: 'अनुमानित मासिक मुनाफा',
      gu: 'અંદાજિત માસિક નફો',
      en: 'Estimated Monthly Profit',
    },
    meaning: {
      hi: 'महीने की बिक्री से माल की लागत और सारे खर्च घटाने के बाद बचने वाली रकम।',
      gu: 'મહિનાના વેચાણમાંથી માલની કિંમત અને બધા ખર્ચ બાદ કર્યા પછી બચતી રકમ.',
      en: 'Money left each month after subtracting product cost and all operating expenses from sales.',
    },
  },
  breakEven: {
    term: {
      hi: 'ब्रेक-ईवन बिंदु',
      gu: 'બ્રેક-ઈવન બિંદુ',
      en: 'Break-Even Point',
    },
    meaning: {
      hi: 'रोज़ के उतने ग्राहक जहाँ न मुनाफा हो न घाटा — सारे खर्च निकल जाएं।',
      gu: 'રોજના એટલા ગ્રાહકો જ્યાં ન નફો થાય ન ખોટ — બધા ખર્ચ નીકળી જાય.',
      en: 'Minimum daily customers needed to cover all expenses (zero profit, zero loss).',
    },
  },
};

export const UI_TEXT = {
  brandName: { hi: 'व्यापार शक्ति', gu: 'વ્યાપાર શક્તિ', en: 'Vyapar Shakti' },
  brandTag: {
    hi: 'आपके गाँव का स्मार्ट व्यवसाय सलाहकार',
    gu: 'તમારા ગામનો સ્માર્ટ વ્યવસાય સલાહકાર',
    en: 'Smart Rural Business Advisor',
  },
  nav: {
    home: { hi: 'होम', gu: 'હોમ', en: 'Home' },
    findBusiness: { hi: 'व्यवसाय खोजें', gu: 'વ્યવસાય શોધો', en: 'Find a Business' },
    market: { hi: 'स्थानीय बाजार', gu: 'સ્થાનિક બજાર', en: 'Local Market' },
    feasibility: { hi: 'व्यवसाय की जाँच', gu: 'વ્યવસાય તપાસ', en: 'Check My Business' },
    loans: { hi: 'लोन और वित्त', gu: 'લોન અને નાણાં', en: 'Loan & Finance' },
    repayment: { hi: 'किस्त योजना', gu: 'હપ્તા યોજના', en: 'Repayment Plan' },
    reports: { hi: 'मेरी रिपोर्ट', gu: 'મારી રિપોર્ટ', en: 'My Reports' },
    assistant: { hi: 'ग्रामसाथी AI', gu: 'ગ્રામસાથી AI', en: 'GramSathi AI' },
    account: { hi: 'मेरा खाता', gu: 'મારું ખાતું', en: 'My Account' },
    help: { hi: 'मदद', gu: 'મદદ', en: 'Help' },
  },
  hero: {
    badge: {
      hi: 'सरल भाषा • आवाज़ से सलाह • पारदर्शी हिसाब',
      gu: 'સરળ ભાષા • અવાજથી સલાહ • પારદર્શક હિસાબ',
      en: 'Simple Language • Voice First • Clear Math',
    },
    title: {
      hi: 'अपने गाँव में अपना व्यवसाय शुरू करें, सही जानकारी के साथ।',
      gu: 'તમારા ગામમાં તમારો વ્યવસાય શરૂ કરો, સાચી માહિતી સાથે.',
      en: 'Start your village business with the right guidance.',
    },
    subtitle: {
      hi: 'सही व्यवसाय चुनें, अपने आसपास का बाजार समझें और अपने पैसों की बेहतर योजना बनाएं।',
      gu: 'યોગ્ય વ્યવસાય પસંદ કરો, આસપાસનું બજાર સમજો અને તમારા પૈસાની સારી યોજના બનાવો.',
      en: 'Choose the right business, understand your local market, and plan your money with confidence.',
    },
    ctaPrimary: { hi: 'मेरा व्यवसाय खोजें', gu: 'મારો વ્યવસાય શોધો', en: 'Find My Business' },
    ctaSecondary: { hi: 'मुझे लोन की जानकारी चाहिए', gu: 'મને લોનની માહિતી જોઈએ છે', en: 'I Need Loan Info' },
    ctaVoice: { hi: 'बोलकर बताएं', gu: 'બોલીને જણાવો', en: 'Speak Now' },
    floating1Title: { hi: '90:10 लोन मॉडल', gu: '90:10 લોન મોડલ', en: '90:10 Loan Model' },
    floating1Sub: { hi: '₹1 लाख पर ₹10 लाख तक योजना', gu: '₹1 લાખ પર ₹10 લાખ સુધી યોજના', en: 'Plan ₹10L with ₹1L margin' },
    floating2Title: { hi: '5–10 किमी बाजार', gu: '5–10 કિમી બજાર', en: '5–10 km Market' },
    floating2Sub: { hi: 'आसपास के गाँव व मांग', gu: 'આસપાસના ગામ અને માંગ', en: 'Local villages & demand' },
  },
  quickStart: {
    heading: { hi: 'आप क्या करना चाहते हैं?', gu: 'તમે શું કરવા માંગો છો?', en: 'What would you like to do?' },
    cards: [
      {
        title: { hi: 'नया व्यवसाय शुरू करना', gu: 'નવો વ્યવસાય શરૂ કરવો', en: 'Start a New Business' },
        desc: {
          hi: 'अपनी पूंजी और गाँव के अनुसार सही काम चुनें।',
          gu: 'તમારી મૂડી અને ગામ મુજબ યોગ્ય કામ પસંદ કરો.',
          en: 'Pick a practical business for your budget & village.',
        },
        to: '/find-business',
      },
      {
        title: { hi: 'अपने व्यवसाय की जाँच करना', gu: 'તમારા વ્યવસાયની તપાસ કરવી', en: 'Check My Business' },
        desc: {
          hi: 'रोज़ की बिक्री, खर्च और अनुमानित मुनाफा देखें।',
          gu: 'રોજનું વેચાણ, ખર્ચ અને અંદાજિત નફો જુઓ.',
          en: 'Estimate daily sales, costs, break-even and profit.',
        },
        to: '/feasibility',
      },
      {
        title: { hi: 'सरकारी लोन की जानकारी लेना', gu: 'સરકારી લોનની માહિતી લેવી', en: 'Explore Loan Schemes' },
        desc: {
          hi: '6.5% और 8% योजनाओं में संभावित लोन जानें।',
          gu: '6.5% અને 8% યોજનાઓમાં સંભવિત લોન જાણો.',
          en: 'Calculate indicative Micro Finance & Term Loan options.',
        },
        to: '/loan-assistant',
      },
      {
        title: { hi: 'व्यवसाय चलाने की योजना बनाना', gu: 'વ્યવસાય ચલાવવાની યોજના બનાવવી', en: 'Build My Business Plan' },
        desc: {
          hi: 'किस्त योजना और PDF रिपोर्ट तैयार करें।',
          gu: 'હપ્તા યોજના અને PDF રિપોર્ટ તૈયાર કરો.',
          en: 'Create repayment schedule & downloadable report.',
        },
        to: '/reports',
      },
    ],
  },
  categories: {
    heading: { hi: 'लोकप्रिय ग्रामीण व्यवसाय', gu: 'લોકપ્રિય ગ્રામીણ વ્યવસાયો', en: 'Popular Rural Businesses' },
    sub: {
      hi: 'किसी भी व्यवसाय को चुनें और उसकी अनुमानित लागत व कमाई समझें।',
      gu: 'કોઈપણ વ્યવસાય પસંદ કરો અને તેનો અંદાજિત ખર્ચ અને કમાણી સમજો.',
      en: 'Tap any category to explore estimated investment and local potential.',
    },
  },
  howItWorks: {
    heading: { hi: 'यह कैसे काम करता है?', gu: 'આ કેવી રીતે કામ કરે છે?', en: 'How It Works' },
    steps: [
      {
        num: '1',
        title: { hi: 'अपनी जानकारी बताएं', gu: 'તમારી માહિતી જણાવો', en: 'Share Your Details' },
        desc: { hi: 'बोलकर या चुनकर गाँव और पैसे बताएं।', gu: 'બોલીને કે પસંદ કરીને ગામ અને પૈસા જણાવો.', en: 'Speak or tap your location and capital.' },
      },
      {
        num: '2',
        title: { hi: 'आसपास का बाजार समझें', gu: 'આસપાસનું બજાર સમજો', en: 'Understand Local Market' },
        desc: { hi: '5–10 किमी दायरे के मौके और जोखिम देखें।', gu: '5–10 કિમીની તકો અને જોખમો જુઓ.', en: 'See 5–10 km opportunities, SWOT & map.' },
      },
      {
        num: '3',
        title: { hi: 'खर्च और कमाई समझें', gu: 'ખર્ચ અને કમાણી સમજો', en: 'Check Cost & Profit' },
        desc: { hi: 'सरल चार्ट में लोन, किस्त और मुनाफा देखें।', gu: 'સરળ ચાર્ટમાં લોન, હપ્તા અને નફો જુઓ.', en: 'Visual charts for loan, EMI & scenarios.' },
      },
      {
        num: '4',
        title: { hi: 'अपनी व्यवसाय योजना पाएं', gu: 'તમારી વ્યવસાય યોજના મેળવો', en: 'Get Your Full Plan' },
        desc: { hi: 'पूरी रिपोर्ट अपनी भाषा में डाउनलोड या प्रिंट करें।', gu: 'સંપૂર્ણ રિપોર્ટ તમારી ભાષામાં ડાઉનલોડ કે પ્રિન્ટ કરો.', en: 'Download, print, share or save PDF report.' },
      },
    ],
  },
  trust: {
    heading: { hi: 'व्यापार शक्ति पर भरोसा क्यों करें?', gu: 'વ્યાપાર શક્તિ પર વિશ્વાસ કેમ કરવો?', en: 'Why Trust Vyapar Shakti?' },
    items: [
      { hi: 'हिन्दी, गुजराती और अंग्रेजी में सरल सलाह', gu: 'હિન્દી, ગુજરાતી અને અંગ્રેજીમાં સરળ સલાહ', en: 'Regional language support (Hindi, Gujarati, English)' },
      { hi: 'आसान वित्तीय चित्र और ऑडियो स्पष्टीकरण', gu: 'સરળ નાણાકીય ચિત્રો અને ઓડિયો સમજૂતી', en: 'Simple visual & audio financial explanations' },
      { hi: 'पारदर्शी गणित और हर अनुमान के नियम साफ़', gu: 'પારદર્શક ગણિત અને દરેક અંદાજના નિયમો સ્પષ્ટ', en: 'Transparent deterministic calculations' },
      { hi: 'सत्यापित, उपयोगकर्ता और अनुमानित डेटा अलग-अलग', gu: 'ચકાસાયેલ, વપરાશકર્તા અને અંદાજિત ડેટા અલગ-અલગ', en: 'Clear separation of verified, user & estimated data' },
      { hi: 'पूरी तरह स्वतंत्र मार्गदर्शन (कोई गारंटी दावा नहीं)', gu: 'સ્વતંત્ર માર્ગદર્શન (કોઈ ગેરંટી દાવો નહીં)', en: 'Honest guidance — no unverified govt claims' },
    ],
  },
  common: {
    listen: { hi: 'सुनें', gu: 'સાંભળો', en: 'Listen' },
    pause: { hi: 'विराम', gu: 'થોભાવો', en: 'Pause' },
    resume: { hi: 'जारी रखें', gu: 'ફરી ચલાવો', en: 'Resume' },
    stopListening: { hi: 'रोकें', gu: 'રોકો', en: 'Stop' },
    repeat: { hi: 'दोबारा सुनें', gu: 'ફરી સાંભળો', en: 'Repeat' },
    speak: { hi: 'बोलें', gu: 'બોલો', en: 'Speak' },
    listening: { hi: 'सुन रहा हूँ...', gu: 'સાંભળી રહ્યો છું...', en: 'Listening...' },
    back: { hi: 'पीछे', gu: 'પાછળ', en: 'Back' },
    next: { hi: 'आगे बढ़ें', gu: 'આગળ વધો', en: 'Next' },
    save: { hi: 'सेव करें', gu: 'સેવ કરો', en: 'Save' },
    clear: { hi: 'हटाएं', gu: 'સાફ કરો', en: 'Clear' },
    reset: { hi: 'शुरू से', gu: 'ફરી સેટ', en: 'Reset' },
    loading: { hi: 'जानकारी तैयार हो रही है...', gu: 'માહિતી તૈયાર થઈ રહી છે...', en: 'Loading...' },
    level1: { hi: '1. सरल जवाब', gu: '1. સરળ જવાબ', en: '1. Simple Answer' },
    level2: { hi: '2. कैसे आया?', gu: '2. કેવી રીતે આવ્યું?', en: '2. Understand How' },
    level3: { hi: '3. पूरी जानकारी', gu: '3. સંપૂર્ણ માહિતી', en: '3. Detailed Info' },
    disclaimerShort: {
      hi: 'यह केवल मार्गदर्शन के लिए अनुमान है। हम किसी सरकारी विभाग से जुड़े होने या लोन स्वीकृति की गारंटी का दावा नहीं करते।',
      gu: 'આ માત્ર માર્ગદર્શન માટે અંદાજ છે. અમે કોઈ સરકારી વિભાગ સાથે જોડાણ કે લોન મંજૂરીની ગેરંટીનો દાવો કરતા નથી.',
      en: 'Indicative guidance only. Vyapar Shakti does not claim government affiliation or guarantee loan approval or income.',
    },
    sourceEstimate: { hi: 'अनुमानित मॉडल', gu: 'અંદાજિત મોડલ', en: 'Model Estimate' },
    sourceVerified: { hi: 'सत्यापित नियम/मैप', gu: 'ચકાસાયેલ નિયમ/નકશો', en: 'Verified Rule / Map' },
    sourceUser: { hi: 'आपकी जानकारी', gu: 'તમારી માહિતી', en: 'User Provided' },
    sourceUnavailable: { hi: 'अभी उपलब्ध नहीं', gu: 'હાલ ઉપલબ્ધ નથી', en: 'Unavailable' },
    print: { hi: 'प्रिंट करें', gu: 'પ્રિન્ટ કરો', en: 'Print' },
    share: { hi: 'शेयर करें', gu: 'શેર કરો', en: 'Share' },
    downloadPdf: { hi: 'PDF डाउनलोड', gu: 'PDF ડાઉનલોડ', en: 'Download PDF' },
  },
  footer: {
    about: { hi: 'हमारे बारे में', gu: 'અમારા વિશે', en: 'About' },
    howItWorks: { hi: 'कैसे काम करता है', gu: 'કેવી રીતે કામ કરે છે', en: 'How it works' },
    contact: { hi: 'संपर्क', gu: 'સંપર્ક', en: 'Contact' },
    privacy: { hi: 'गोपनीयता नीति', gu: 'ગોપનીયતા નીતિ', en: 'Privacy' },
    terms: { hi: 'नियम व शर्तें', gu: 'નિયમો અને શરતો', en: 'Terms' },
    disclaimer: { hi: 'अस्वीकरण', gu: 'અસ્વીકરણ', en: 'Disclaimer' },
  },
};
