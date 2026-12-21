import { BUSINESS_CATEGORIES, DATA_REFERENCE_DATE, INDIAN_LOCATION_COORDS } from '../data/seedData.js';
import { INDIA_STATES } from '../data/indiaLocations.js';
import { getScaGuidanceForState, resolveDemographicBaseline } from '../data/demographicsData.js';
import {
  buildCustomerSegmentation,
  getTop3OpportunitiesForLocation,
  scoreBusinessOpportunity,
} from './marketIntelligence.js';
import { env } from '../config/env.js';
import { BusinessCategoryItem, DataSourceType, Language } from '../types/domain.js';
import { calculateLoanDetails, formatINR } from './financeEngine.js';
import { calculateHaversineKm } from './locationService.js';

export interface DiscoveryInput {
  locationName: string;
  availableMargin: number;
  businessType?: string;
  hasSpace?: boolean;
  existingEquipment?: string;
  preferredScale?: 'MICRO' | 'SMALL' | 'GROWING';
  experienceLevel?: 'BEGINNER' | 'SOME' | 'EXPERIENCED';
  competitorCount?: number | null;
  language?: Language;
}

export type RecommendationBucket = 'SUITABLE' | 'NEEDS_VERIFICATION' | 'HIGH_RISK';

export interface BusinessRecommendation {
  categoryId: string;
  slug: string;
  name: { hi: string; gu: string; en: string };
  businessTitle: { hi: string; gu: string; en: string };
  imagePath: string;
  fitScore: number;
  bucket: RecommendationBucket;
  scoreBreakdown: {
    demand: number;
    competition: number;
    budget: number;
    location: number;
    distribution: number;
    operations: number;
  };
  estimatedProjectCost: number;
  recommendedLoan: number;
  schemeCode: 'MICRO_FINANCE' | 'TERM_LOAN';
  investmentRange: { min: number; max: number };
  demandIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
  competitionIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
  seasonalityRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  localNeed: { hi: string; gu: string; en: string };
  customerGroups: { hi: string; gu: string; en: string };
  budgetSufficiency: { hi: string; gu: string; en: string };
  infrastructureNeeded: { hi: string; gu: string; en: string };
  skillsRequired: { hi: string; gu: string; en: string };
  majorLimitations: { hi: string; gu: string; en: string };
  advantages: { hi: string; gu: string; en: string }[];
  risks: { hi: string; gu: string; en: string }[];
  needsVerification: { hi: string; gu: string; en: string }[];
  reason: { hi: string; gu: string; en: string };
  defaults: {
    dailyCustomers: number;
    sellingPrice: number;
    unitCost: number;
    monthlyFixed: BusinessCategoryItem['defaultMonthlyFixed'];
  };
  sourceType: DataSourceType;
  sourceLabel: string;
  sourceDate: string;
}

const CATEGORY_GUIDE_META: Record<
  string,
  {
    localNeed: { hi: string; gu: string; en: string };
    customerGroups: { hi: string; gu: string; en: string };
    infra: { hi: string; gu: string; en: string };
    skills: { hi: string; gu: string; en: string };
    limitation: { hi: string; gu: string; en: string };
  }
> = {
  dairy: {
    localNeed: {
      en: 'Daily fresh milk, curd, ghee & buttermilk supply for households and tea shops.',
      hi: 'घर-घर और चाय की दुकानों के लिए रोज़ाना ताज़ा दूध, दही, घी व छाछ की जरूरत।',
      gu: 'ઘર અને ચાની દુકાનો માટે રોજિંદું તાજું દૂધ, દહીં, ઘી અને છાશ.',
    },
    customerGroups: {
      en: 'Families with children, tea stalls, small eateries, sweet makers.',
      hi: 'परिवार, चाय दुकानें, छोटे होटल व मिठाई विक्रेता।',
      gu: 'પરિવારો, ચાની દુકાનો, નાની હોટલો અને મીઠાઈ બનાવનારા.',
    },
    infra: {
      en: 'Chiller/fridge, milk cans, weighing scale, clean water & electricity backup.',
      hi: 'चिलर/फ्रिज, दूध केन, तौल कांटा, साफ पानी और बिजली।',
      gu: 'ચિલર/ફ્રીજ, દૂધના કેન, વજન કાંટો, ચોખ્ખું પાણી અને વીજળી.',
    },
    skills: {
      en: 'Basic hygiene, fat/quality testing, daily morning/evening delivery discipline.',
      hi: 'साफ-सफाई, दूध की गुणवत्ता/फैट जाँच और सुबह-शाम समय पर वितरण।',
      gu: 'સ્વચ્છતા, ફેટ/ગુણવત્તા તપાસ અને સમયસર સવાર-સાંજ વિતરણ.',
    },
    limitation: {
      en: 'Perishable stock spoils quickly without reliable cooling and quick buyers.',
      hi: 'खराब होने वाला माल है; ठंडक (कूलिंग) और नियमित खरीदार के बिना नुकसान हो सकता है।',
      gu: 'જલ્દી બગડતો માલ છે; કૂલિંગ અને નિયમિત ખરીદનાર વગર નુકસાન થઈ શકે.',
    },
  },
  grocery: {
    localNeed: {
      en: 'Everyday grains, oil, spices, soap & essentials without travelling to the town.',
      hi: 'शहर जाए बिना रोज़मर्रा का राशन, तेल, मसाला, साबुन आदि गाँव में ही मिलना।',
      gu: 'શહેર ગયા વગર રોજિંદું અનાજ, તેલ, મસાલા અને જીવનજરૂરી વસ્તુઓ ગામમાં જ.',
    },
    customerGroups: {
      en: 'All village households, nearby hamlets, labourers buying small daily packs.',
      hi: 'गाँव के सभी परिवार, आसपास के मजरे और छोटे पैक खरीदने वाले श्रमिक।',
      gu: 'ગામના બધા પરિવારો અને નજીકના ફળિયાના ગ્રાહકો.',
    },
    infra: {
      en: 'Small road-facing room, steel/wood racks, counter, weighing scale, UPI QR.',
      hi: 'सड़क किनारे छोटा कमरा, रैक, काउंटर, तौल कांटा और UPI सुविधा।',
      gu: 'રસ્તા પાસે નાની દુકાન, રેક, કાઉન્ટર, વજન કાંટો અને UPI QR.',
    },
    skills: {
      en: 'Simple stock counting, cashbook discipline, polite customer handling.',
      hi: 'सरल हिसाब-किताब, स्टॉक प्रबंधन और मीठा व्यवहार।',
      gu: 'સરળ હિસાબ-કિતાબ, સ્ટોક સંચાલન અને સારો વ્યવહાર.',
    },
    limitation: {
      en: 'Low margin per item and risk of money getting stuck in informal credit (udhari).',
      hi: 'प्रति वस्तु मुनाफा कम होता है और उधारी में पैसे फँसने का खतरा रहता है।',
      gu: 'દરેક વસ્તુ પર નફો ઓછો હોય છે અને ઉધારીમાં પૈસા ફસાવાનું જોખમ રહે છે.',
    },
  },
  tailoring: {
    localNeed: {
      en: 'Affordable clothing stitching, alterations & school uniforms locally.',
      hi: 'कपड़ों की सिलाई, मरम्मत और स्कूल यूनिफॉर्म के लिए स्थानीय सुविधा।',
      gu: 'કપડાંની સિલાઈ, રિપેરિંગ અને સ્કૂલ યુનિફોર્મની સ્થાનિક જરૂરિયાત.',
    },
    customerGroups: {
      en: 'Women, school children families, wedding/festival customers.',
      hi: 'महिलाएं, स्कूल के बच्चों वाले परिवार, त्योहार व शादी के ग्राहक।',
      gu: 'મહિલાઓ, સ્કૂલના બાળકોવાળા પરિવારો અને તહેવાર/લગ્નના ગ્રાહકો.',
    },
    infra: {
      en: '1–2 sewing machines, cutting table, iron, scissors & well-lit room.',
      hi: '1–2 सिलाई मशीन, कटिंग टेबल, प्रेस, कैंची और रोशनी वाला कमरा।',
      gu: '1–2 સિલાઈ મશીન, કટિંગ ટેબલ, ઈસ્ત્રી, કાતર અને સારી લાઈટવાળો રૂમ.',
    },
    skills: {
      en: 'Basic tailoring, measurements & neat finishing; can start from home.',
      hi: 'सिलाई, नाप लेने और सफाईदार काम का कौशल; घर से शुरू किया जा सकता है।',
      gu: 'સિલાઈ, માપ અને ફિનિશિંગનું કૌશલ્ય; ઘરેથી પણ શરૂ કરી શકાય.',
    },
    limitation: {
      en: 'Income depends on personal working hours and festival/wedding season peaks.',
      hi: 'आय आपके कार्य घंटों और त्योहार/शादी के सीज़न पर निर्भर करती है।',
      gu: 'આવક તમારા કામના કલાકો અને સીઝન પર આધારિત હોય છે.',
    },
  },
  'food-processing': {
    localNeed: {
      en: 'Clean flour mill (chakki), ground spices, snacks or pickles from local crops.',
      hi: 'स्थानीय अनाज से साफ आटा, मसाले, नमकीन या अचार की सुविधा।',
      gu: 'સ્થાનિક પાકમાંથી ચોખ્ખો લોટ, મસાલા, નાસ્તો કે અથાણાં.',
    },
    customerGroups: {
      en: 'Households, local kirana shops, small caterers & weekly haat buyers.',
      hi: 'परिवार, किराना दुकानें, कैटरर्स और साप्ताहिक हाट के ग्राहक।',
      gu: 'પરિવારો, કરિયાણાની દુકાનો, કેટરર્સ અને હાટના ગ્રાહકો.',
    },
    infra: {
      en: 'Pulverizer/chakki or sealing machine, 3-phase power (if heavy), dry storage.',
      hi: 'चक्की/मसाला मशीन, बिजली कनेक्शन, सीलिंग मशीन और सूखा भंडारण।',
      gu: 'ઘંટી/મસાલા મશીન, વીજળી જોડાણ, સીલિંગ મશીન અને સૂકો સ્ટોરેજ.',
    },
    skills: {
      en: 'Food hygiene, shelf-life packaging, basic machine operation & FSSAI registration.',
      hi: 'खाद्य स्वच्छता, पैकिंग, मशीन संचालन और आवश्यकतानुसार FSSAI पंजीकरण।',
      gu: 'ખાદ્ય સ્વચ્છતા, પેકિંગ, મશીન ચલાવવું અને FSSAI રજિસ્ટ્રેશન.',
    },
    limitation: {
      en: 'Requires consistent electricity and raw material price tracking.',
      hi: 'नियमित बिजली और कच्चे माल के भाव पर नज़र रखना आवश्यक है।',
      gu: 'નિયમિત વીજળી અને કાચા માલના ભાવ પર ધ્યાન રાખવું જરૂરી છે.',
    },
  },
  agriculture: {
    localNeed: {
      en: 'Quality seeds, bio-inputs, sprayers & farm support close to fields.',
      hi: 'खेत के पास ही अच्छे बीज, खाद, स्प्रेयर और कृषि सहायता सेवाएं।',
      gu: 'ખેતરની નજીક જ સારા બિયારણ, ખાતર, સ્પ્રેયર અને ખેતી સેવાઓ.',
    },
    customerGroups: {
      en: 'Small & marginal farmers across 5–10 km surrounding villages.',
      hi: '5–10 किमी दायरे के छोटे और मध्यम किसान।',
      gu: '5–10 કિમી વિસ્તારના નાના અને મધ્યમ ખેડૂતો.',
    },
    infra: {
      en: 'Dry storage room, rental tools/sprayers, weighing balance.',
      hi: 'सूखा गोदाम, किराए के उपकरण/स्प्रेयर और तौल कांटा।',
      gu: 'સૂકો સ્ટોરેજ, ભાડાના સાધનો અને વજન કાંટો.',
    },
    skills: {
      en: 'Understanding of local crops/seasons; licences if selling regulated inputs.',
      hi: 'स्थानीय फसलों व मौसम की समझ; दवा/बीज बिक्री हेतु आवश्यक लाइसेंस।',
      gu: 'સ્થાનિક પાક અને મોસમની સમજ; જરૂરી લાયસન્સ.',
    },
    limitation: {
      en: 'Strongly seasonal income tied to Kharif/Rabi sowing and monsoon.',
      hi: 'आय पूरी तरह खरीफ/रबी मौसम और बारिश पर निर्भर करती है।',
      gu: 'આવક ખરીફ/રબી મોસમ અને વરસાદ પર નિર્ભર છે.',
    },
  },
  'mobile-repair': {
    localNeed: {
      en: 'Fast smartphone repair, screen replacement, chargers & accessories without town travel.',
      hi: 'शहर जाए बिना मोबाइल मरम्मत, स्क्रीन बदलना, चार्जर और एक्सेसरीज़ की सुविधा।',
      gu: 'શહેર ગયા વગર મોબાઇલ રિપેર, સ્ક્રીન બદલવી, ચાર્જર અને એસેસરીઝની સુવિધા.',
    },
    customerGroups: {
      en: 'Village youth, students, farmers using UPI/online apps & local shopkeepers.',
      hi: 'ग्रामीण युवा, छात्र, UPI/ऑनलाइन ऐप इस्तेमाल करने वाले किसान व दुकानदार।',
      gu: 'ગામના યુવાનો, વિદ્યાર્થીઓ, UPI વાપરતા ખેડૂતો અને દુકાનદારો.',
    },
    infra: {
      en: 'Compact worktable, soldering/hot-air station, precision toolkit, inverter & spares cabinet.',
      hi: 'छोटी वर्कटेबल, सोल्डरिंग/हॉट-एयर मशीन, टूलकिट, इनवर्टर और स्पेयर पार्ट्स रैक।',
      gu: 'નાનું વર્કટેબલ, સોલ્ડરિંગ/હોટ-એર મશીન, ટૂલકિટ, ઇન્વર્ટર અને સ્પેર પાર્ટ્સ રેક.',
    },
    skills: {
      en: 'Hands-on hardware/software troubleshooting (short ITI/PMKVY course recommended) & careful handling.',
      hi: 'हार्डवेयर/सॉफ्टवेयर सुधार का प्रशिक्षण (ITI/PMKVY कोर्स सहायक) और सावधानीपूर्वक काम।',
      gu: 'હાર્ડવેર/સોફ્ટવેર રિપેરિંગની તાલીમ (ITI/PMKVY કોર્સ મદદરૂપ) અને ચોકસાઈ.',
    },
    limitation: {
      en: 'Fast-changing phone models mean spare parts must be bought on demand to avoid dead stock.',
      hi: 'तेज़ी से बदलते मॉडल के कारण पुराने स्पेयर पार्ट्स में पूंजी फंसने का जोखिम रहता है।',
      gu: 'મોડલ ઝડપથી બદલાતા હોવાથી વધારાના સ્પેર પાર્ટ્સમાં મૂડી ફસાવાનું જોખમ રહે છે.',
    },
  },
  manufacturing: {
    localNeed: {
      en: 'Local supply of agarbatti, paper plates, detergents, bricks or small utility goods.',
      hi: 'अगरबत्ती, दोना-पत्तल, डिटर्जेंट, ईंट या घरेलू उपयोग के सामान का स्थानीय उत्पादन।',
      gu: 'અગરબત્તી, પેપર પ્લેટ, ડિટર્જન્ટ, ઈંટો અથવા રોજિંદા સામાનનું સ્થાનિક ઉત્પાદન.',
    },
    customerGroups: {
      en: 'Block wholesalers, kirana stores, caterers, wedding planners & nearby weekly markets.',
      hi: 'ब्लॉक थोक व्यापारी, किराना दुकानें, कैटरर्स, टेंट हाउस और साप्ताहिक हाट।',
      gu: 'તાલુકાના જથ્થાબંધ વેપારીઓ, કરિયાણાની દુકાનો, કેટરર્સ અને સાપ્તાહિક હાટ.',
    },
    infra: {
      en: 'Semi-automatic machine, covered shed, reliable 1/3-phase power, raw material & finished stock area.',
      hi: 'सेमी-ऑटोमेटिक मशीन, टिन शेड/कमरा, नियमित बिजली, कच्चे और तैयार माल के लिए जगह।',
      gu: 'સેમી-ઓટોમેટિક મશીન, શેડ/રૂમ, નિયમિત વીજળી, કાચા અને તૈયાર માલની જગ્યા.',
    },
    skills: {
      en: 'Machine operation, batch quality control, packaging, wholesale negotiation & Udyam registration.',
      hi: 'मशीन चलाना, गुणवत्ता नियंत्रण, पैकिंग, थोक बिक्री और उद्यम रजिस्ट्रेशन।',
      gu: 'મશીન સંચાલન, ગુણવત્તા નિયંત્રણ, પેકિંગ, જથ્થાબંધ વેચાણ અને ઉદ્યમ રજિસ્ટ્રેશન.',
    },
    limitation: {
      en: 'Higher upfront capital and dependence on repeat bulk buyers; confirm buyer tie-ups before buying machines.',
      hi: 'शुरुआती लागत अधिक होती है; मशीन लेने से पहले कम से कम 3–5 थोक खरीदार पक्के करें।',
      gu: 'શરૂઆતનો ખર્ચ વધુ હોય છે; મશીન ખરીદતા પહેલા 3–5 જથ્થાબંધ ખરીદદારો નક્કી કરો.',
    },
  },
  services: {
    localNeed: {
      en: 'Accessible digital/CSC services, photocopy, online forms, tailoring-allied or repair help locally.',
      hi: 'गाँव में ही ऑनलाइन फॉर्म, फोटोकॉपी, बैंकिंग/CSC और ज़रूरी स्थानीय सेवाओं की सुविधा।',
      gu: 'ગામમાં જ ઓનલાઈન ફોર્મ, ઝેરોક્ષ, બેંકિંગ/CSC અને જરૂરી સ્થાનિક સેવાઓની સુવિધા.',
    },
    customerGroups: {
      en: 'Families, students, pension/scheme beneficiaries, farmers & nearby village offices.',
      hi: 'परिवार, छात्र, सरकारी योजना/पेंशन लाभार्थी, किसान और स्थानीय कार्यालय।',
      gu: 'પરિવારો, વિદ્યાર્થીઓ, સરકારી યોજના/પેન્શન લાભાર્થીઓ, ખેડૂતો અને કચેરીઓ.',
    },
    infra: {
      en: 'Laptop/computer, multifunction printer, laminator, stable internet & inverter backup.',
      hi: 'लैपटॉप/कंप्यूटर, प्रिंटर-स्कैनर, लैमिनेटर, तेज़ इंटरनेट और इनवर्टर बैकअप।',
      gu: 'લેપટોપ/કમ્પ્યુટર, પ્રિન્ટર-સ્કેનર, લેમિનેટર, સારું ઇન્ટરનેટ અને ઇન્વર્ટર.',
    },
    skills: {
      en: 'Basic computer/internet literacy, accurate form filling, honest service & transparent fees.',
      hi: 'बेसिक कंप्यूटर/इंटरनेट ज्ञान, सही फॉर्म भरना, ईमानदार सेवा और तय शुल्क।',
      gu: 'બેઝિક કમ્પ્યુટર/ઇન્ટરનેટ જ્ઞાન, ચોકસાઈપૂર્વક ફોર્મ ભરવું અને નિશ્ચિત ફી.',
    },
    limitation: {
      en: 'Income depends on internet/power uptime and footfall; keep multiple utility services together.',
      hi: 'कमाई इंटरनेट और बिजली की उपलब्धता पर निर्भर है; कई छोटी सेवाएं एक साथ जोड़ें।',
      gu: 'આવક ઇન્ટરનેટ અને વીજળી પર નિર્ભર છે; એકસાથે અનેક નાની સેવાઓ રાખો.',
    },
  },
  poultry: {
    localNeed: {
      en: 'Steady local supply of fresh eggs, broiler or country chicken in villages and nearby towns.',
      hi: 'गाँव व कस्बे में ताज़ा अंडे, ब्रॉयलर या देसी मुर्गी की नियमित स्थानीय आपूर्ति।',
      gu: 'ગામ અને નજીકના શહેરમાં તાજા ઈંડા, બ્રોઈલર કે દેશી મરઘાંનો નિયમિત પુરવઠો.',
    },
    customerGroups: {
      en: 'Local households, meat shops, dhabas/eateries & block-level poultry traders.',
      hi: 'स्थानीय परिवार, मीट दुकानें, ढाबे/होटल और ब्लॉक स्तर के व्यापारी।',
      gu: 'સ્થાનિક પરિવારો, મીટ દુકાનો, ઢાબા/હોટલ અને તાલુકાના વેપારીઓ.',
    },
    infra: {
      en: 'Ventilated wire-mesh shed, drinkers/feeders, brooding heaters, clean water & power backup.',
      hi: 'हवादार जालीदार शेड, दाना-पानी के बर्तन, हीटर/लाइट, साफ पानी और बिजली बैकअप।',
      gu: 'હવાદાર જાળીવાળો શેડ, દાણા-પાણીના વાસણો, હીટર/લાઈટ, ચોખ્ખું પાણી અને વીજળી બેકઅપ.',
    },
    skills: {
      en: 'Vaccination/biosecurity discipline, feed management, shed temperature care & vet contact.',
      hi: 'टीकाकरण/साफ-सफाई, दाना प्रबंधन, तापमान देखरेख और पशु चिकित्सक से नियमित संपर्क।',
      gu: 'રસીકરણ/સ્વચ્છતા, દાણા વ્યવસ્થાપન, તાપમાન સંભાળ અને પશુ ડોક્ટરનો સંપર્ક.',
    },
    limitation: {
      en: 'Disease outbreaks, summer heat stress and feed price spikes can erase batch profit quickly.',
      hi: 'बीमारी, तेज़ गर्मी और दाने के भाव बढ़ने से पूरे बैच का मुनाफा घट सकता है।',
      gu: 'રોગચાળો, વધુ ગરમી અને દાણાના ભાવ વધવાથી આખા બેચનો નફો ઘટી શકે છે.',
    },
  },
  retail: {
    localNeed: {
      en: 'Affordable readymade clothes, footwear, steel utensils & household items close to home.',
      hi: 'किफायती रेडीमेड कपड़े, जूते-चप्पल, बर्तन और घरेलू सामान की स्थानीय दुकान।',
      gu: 'વ્યાજબી ભાવે રેડીમેડ કપડાં, ચપ્પલ, વાસણ અને ઘરવખરીનો સામાન ગામમાં જ.',
    },
    customerGroups: {
      en: 'Families, school children, wedding/festival shoppers & surrounding hamlet residents.',
      hi: 'परिवार, स्कूल जाने वाले बच्चे, शादी/त्योहार के खरीदार और आसपास के गाँववासी।',
      gu: 'પરિવારો, વિદ્યાર્થીઓ, લગ્ન/તહેવારના ગ્રાહકો અને આસપાસના ગામોના લોકો.',
    },
    infra: {
      en: 'Market-facing shop, display racks/hangers, glass counter, trial corner, lighting & UPI QR.',
      hi: 'मुख्य बाजार में दुकान, डिस्प्ले रैक/हैंगर, काउंटर, रोशनी और UPI QR व्यवस्था।',
      gu: 'મુખ્ય બજારમાં દુકાન, ડિસ્પ્લે રેક/હેંગર, કાઉન્ટર, લાઈટ અને UPI QR વ્યવસ્થા.',
    },
    skills: {
      en: 'Seasonal stock planning, wholesale sourcing, size/trend selection & firm credit control.',
      hi: 'सीज़न के अनुसार स्टॉक चयन, थोक खरीद, आकर्षक सजावट और उधारी पर नियंत्रण।',
      gu: 'સીઝન મુજબ સ્ટોક પસંદગી, જથ્થાબંધ ખરીદી અને ઉધારી પર નિયંત્રણ.',
    },
    limitation: {
      en: 'Slow-moving sizes or outdated designs lock cash; buy small trial lots first.',
      hi: 'न बिकने वाले साइज़ या पुराने डिज़ाइन में पूंजी फंस जाती है; शुरुआत में कम स्टॉक लें।',
      gu: 'ન વેચાતી સાઈઝ કે જૂની ડિઝાઈનમાં મૂડી અટકી શકે છે; શરૂઆતમાં ઓછો સ્ટોક લાવો.',
    },
  },
  'transport-delivery': {
    localNeed: {
      en: 'Reliable mandi-to-shop cargo haulage, construction/agri material drop & last-mile delivery.',
      hi: 'मंडी से दुकान तक माल ढुलाई, खेती सामग्री परिवहन और गांवों में समयबद्ध डिलीवरी।',
      gu: 'મંડીથી દુકાન સુધી માલ પરિવહન, ખેતી સામાન અને ગામડાઓમાં સમયસર ડિલિવરી.',
    },
    customerGroups: {
      en: 'Farmers, kirana/hardware shops, dairy units, brick/cement sellers & online parcel hubs.',
      hi: 'किसान, किराना/हार्डवेयर दुकानदार, डेयरी इकाइयाँ और स्थानीय पार्सल केंद्र।',
      gu: 'ખેડૂતો, કરિયાણા/હાર્ડવેર દુકાનદારો, ડેરી એકમો અને સ્થાનિક પાર્સલ હબ.',
    },
    infra: {
      en: 'E-rickshaw loader or mini cargo vehicle, commercial insurance, charging/parking space & tarp.',
      hi: 'ई-रिक्शा लोडर या छोटा मालवाहक वाहन, कमर्शियल बीमा, चार्जिंग/पार्किंग जगह व तिरपाल।',
      gu: 'ઈ-રિક્ષા લોડર અથવા નાનું ટેમ્પો, વીમો, ચાર્જિંગ/પાર્કિંગ જગ્યા અને તાડપત્રી.',
    },
    skills: {
      en: 'Valid commercial driving licence, route planning, basic vehicle upkeep & trip ratebook.',
      hi: 'वैध ड्राइविंग लाइसेंस, रूट योजना, वाहन रखरखाव और किराया/ट्रिप का साफ हिसाब।',
      gu: 'માન્ય ડ્રાઈવિંગ લાયસન્સ, રૂટ આયોજન, વાહન સંભાળ અને ભાડાનો સરળ હિસાબ.',
    },
    limitation: {
      en: 'Breakdown repairs, fuel/battery replacement and empty return trips reduce daily net profit.',
      hi: 'वाहन खराबी, ईंधन/बैटरी खर्च और खाली वापसी से रोज़ का शुद्ध मुनाफा घट सकता है।',
      gu: 'વાહન રિપેર, ઈંધણ/બેટરી ખર્ચ અને ખાલી ફેરાથી રોજનો નફો ઘટી શકે છે.',
    },
  },
  'other-rural': {
    localNeed: {
      en: 'Practical local trades such as salon, laundry, tent/utensil rental, welding or artisan crafts.',
      hi: 'सैलून, लॉन्ड्री, टेंट/बर्तन किराया, वेल्डिंग या हस्तशिल्प जैसी ज़रूरी स्थानीय सेवाएं।',
      gu: 'સલૂન, લોન્ડ્રી, ટેન્ટ/વાસણ ભાડું, વેલ્ડિંગ અથવા હસ્તકલા જેવી સ્થાનિક સેવાઓ.',
    },
    customerGroups: {
      en: 'Village households, wedding/event organizers, farmers & neighbouring gram panchayats.',
      hi: 'गाँव के परिवार, शादी/समारोह आयोजक, किसान और आसपास की ग्राम पंचायतें।',
      gu: 'ગામના પરિવારો, લગ્ન/પ્રસંગ આયોજકો, ખેડૂતો અને નજીકના ગામો.',
    },
    infra: {
      en: 'Trade-specific tools, compact workspace/storage shed, power connection & clean customer area.',
      hi: 'काम से जुड़े टूलकिट/उपकरण, छोटी कार्यशाला/गोदाम, बिजली और साफ ग्राहक जगह।',
      gu: 'કામ મુજબના સાધનો, નાની જગ્યા/સ્ટોરેજ, વીજળી જોડાણ અને ચોખ્ખી બેઠક વ્યવસ્થા.',
    },
    skills: {
      en: 'Proven hands-on trade skill, fair transparent rates, punctual service & simple cashbook.',
      hi: 'कार्य में व्यावहारिक दक्षता, उचित व पारदर्शी रेट, समय पर सेवा और सरल हिसाब।',
      gu: 'કામની વ્યવહારિક કુશળતા, વાજબી ભાવ, સમયસર સેવા અને સરળ હિસાબ.',
    },
    limitation: {
      en: 'Earnings often tie closely to personal skill/hours or event seasons; verify repeat demand first.',
      hi: 'कमाई निजी मेहनत या समारोह सीज़न पर निर्भर करती है; नियमित मांग पहले जाँच लें।',
      gu: 'આવક અંગત મહેનત કે પ્રસંગોની સીઝન પર આધારિત હોય છે; નિયમિત માંગ ચકાસો.',
    },
  },
};

function getGuideMetaForCategory(slug: string, catName: { hi: string; gu: string; en: string }) {
  return (
    CATEGORY_GUIDE_META[slug] || {
      localNeed: {
        en: `Convenient local access to ${catName.en.toLowerCase()} within the village cluster.`,
        hi: `गाँव के आसपास ही ${catName.hi} की भरोसेमंद सुविधा।`,
        gu: `ગામની આસપાસ જ ${catName.gu} ની વિશ્વસનીય સુવિધા.`,
      },
      customerGroups: {
        en: 'Local village households, nearby hamlets & small businesses.',
        hi: 'गाँव के परिवार, आसपास के मजरे और छोटे दुकानदार।',
        gu: 'ગામના પરિવારો, નજીકના ગામો અને નાના વેપારીઓ.',
      },
      infra: {
        en: 'Basic workspace/tools, electricity & digital payment (UPI) readiness.',
        hi: 'आवश्यक स्थान/उपकरण, बिजली और डिजिटल (UPI) भुगतान व्यवस्था।',
        gu: 'જરૂરી જગ્યા/સાધનો, વીજળી અને UPI ચુકવણી વ્યવસ્થા.',
      },
      skills: {
        en: 'Hands-on category experience or short local training plus simple bookkeeping.',
        hi: 'काम का व्यावहारिक ज्ञान या छोटा प्रशिक्षण और सरल हिसाब-किताब।',
        gu: 'કામનો વ્યવહારિક અનુભવ અથવા નાની તાલીમ અને સરળ હિસાબ.',
      },
      limitation: {
        en: 'Verify actual local demand, input costs and competition before buying equipment.',
        hi: 'उपकरण खरीदने से पहले स्थानीय मांग, लागत और प्रतिस्पर्धा की जाँच ज़रूर करें।',
        gu: 'સાધનો ખરીદતા પહેલા સ્થાનિક માંગ, ખર્ચ અને હરીફાઈ તપાસો.',
      },
    }
  );
}

const marketCache = new Map<string, { data: any; expiresAt: number }>();
const MARKET_CACHE_TTL_MS = 15 * 60 * 1000;

export function resolveCoordinates(locationName: string): {
  lat: number;
  lng: number;
  state: string;
  district: string;
  resolvedFrom: DataSourceType;
  isApproximate: boolean;
} {
  const clean = (locationName || '').trim().toLowerCase();
  for (const [key, value] of Object.entries(INDIAN_LOCATION_COORDS)) {
    if (clean.includes(key)) {
      return { ...value, resolvedFrom: 'OFFICIAL_PUBLIC_DATASET', isApproximate: true };
    }
  }
  for (const st of INDIA_STATES) {
    for (const d of st.districts) {
      if (clean.includes(d.name.toLowerCase()) && d.lat && d.lng) {
        return {
          lat: d.lat,
          lng: d.lng,
          state: st.name.en,
          district: d.name,
          resolvedFrom: 'OFFICIAL_PUBLIC_DATASET',
          isApproximate: true,
        };
      }
    }
  }
  return {
    lat: 23.2599,
    lng: 77.4126,
    state: 'India (Approximate center)',
    district: locationName || 'User specified location',
    resolvedFrom: 'USER_PROVIDED',
    isApproximate: true,
  };
}

export function discoverBusinesses(input: DiscoveryInput) {
  const margin = Math.max(0, Number(input.availableMargin) || 0);
  const loanSummary = calculateLoanDetails({ availableMargin: margin || 10000 });
  const targetProjectCost = loanSummary.projectCost;
  const locationMeta = resolveCoordinates(input.locationName);

  const scored: BusinessRecommendation[] = BUSINESS_CATEGORIES.map((cat) => {
    const pref = (input.businessType || '').toLowerCase();
    const matchesPref = Boolean(pref && (cat.slug === pref || cat.id === pref || cat.name.en.toLowerCase().includes(pref)));

    // Explainable 6-factor scoring (sum = 100 pts, NOT a probability of success!)
    const demandPts = cat.demandLevel === 'HIGH' ? 21 : cat.demandLevel === 'MEDIUM' ? 15 : 9; // max 25
    let competitionPts = 10; // max 20
    if (typeof input.competitorCount === 'number') {
      competitionPts = input.competitorCount === 0 ? 17 : input.competitorCount <= 3 ? 14 : input.competitorCount <= 6 ? 10 : 5;
    } else {
      competitionPts = cat.competitionLevel === 'LOW' ? 16 : cat.competitionLevel === 'MEDIUM' ? 12 : 8;
    }
    let budgetPts = 6; // max 20
    const fitsBudget = targetProjectCost >= cat.minInvestment && targetProjectCost <= cat.maxInvestment * 1.15;
    const slightlyBelow = targetProjectCost >= cat.minInvestment * 0.7 && targetProjectCost < cat.minInvestment;
    if (fitsBudget) budgetPts = 18;
    else if (slightlyBelow) budgetPts = 11;
    else if (targetProjectCost > cat.maxInvestment * 1.15) budgetPts = 14;
    else budgetPts = 4;

    let locationPts = matchesPref ? 14 : 10; // max 15
    if (input.hasSpace === false && !cat.spaceRequired) locationPts = Math.min(15, locationPts + 3);
    else if (input.hasSpace === false && cat.spaceRequired) locationPts = Math.max(4, locationPts - 4);
    else if (input.hasSpace === true && cat.spaceRequired) locationPts = Math.min(15, locationPts + 2);

    const distributionPts = ['grocery', 'dairy', 'food-processing', 'agriculture', 'transport-delivery'].includes(cat.slug) ? 8 : 6; // max 10
    let operationsPts = cat.seasonalityRisk === 'LOW' ? 9 : cat.seasonalityRisk === 'MEDIUM' ? 6 : 4; // max 10
    if (input.experienceLevel === 'BEGINNER' && ['grocery', 'dairy', 'tailoring', 'services'].includes(cat.slug)) {
      operationsPts = Math.min(10, operationsPts + 1);
    } else if (input.experienceLevel === 'EXPERIENCED' && ['manufacturing', 'food-processing', 'poultry'].includes(cat.slug)) {
      operationsPts = Math.min(10, operationsPts + 1);
    }
    if (input.preferredScale === 'MICRO' && cat.minInvestment <= 120000) budgetPts = Math.min(20, budgetPts + 2);
    if (input.preferredScale === 'GROWING' && cat.maxInvestment >= 1200000) budgetPts = Math.min(20, budgetPts + 2);

    const rawScore = demandPts + competitionPts + budgetPts + locationPts + distributionPts + operationsPts;
    const score = Math.max(25, Math.min(96, rawScore));

    // 3-category recommendation buckets
    let bucket: RecommendationBucket = 'NEEDS_VERIFICATION';
    if (targetProjectCost < cat.minInvestment * 0.7 || score < 55 || (cat.seasonalityRisk === 'HIGH' && input.experienceLevel === 'BEGINNER' && !fitsBudget)) {
      bucket = 'HIGH_RISK';
    } else if (score >= 70 && targetProjectCost >= cat.minInvestment) {
      bucket = 'SUITABLE';
    } else {
      bucket = 'NEEDS_VERIFICATION';
    }

    const sample = cat.sampleBusinesses[0];
    const meta = getGuideMetaForCategory(cat.slug, cat.name);
    const budgetSufficiency = fitsBudget
      ? {
          en: `Budget suitable (${formatINR(targetProjectCost)} vs typical ${formatINR(cat.minInvestment)}–${formatINR(cat.maxInvestment)}).`,
          hi: `बजट उपयुक्त (${formatINR(targetProjectCost)} बनाम सामान्य ${formatINR(cat.minInvestment)}–${formatINR(cat.maxInvestment)})।`,
          gu: `બજેટ યોગ્ય છે (${formatINR(targetProjectCost)} vs સામાન્ય ${formatINR(cat.minInvestment)}–${formatINR(cat.maxInvestment)}).`,
        }
      : targetProjectCost < cat.minInvestment
      ? {
          en: `Capital gap: typically needs ${formatINR(cat.minInvestment)} project cost (you have ~${formatINR(targetProjectCost)}). Start smaller or add margin.`,
          hi: `पूंजी कम है: सामान्यतः ${formatINR(cat.minInvestment)} लागत चाहिए (आपकी सीमा ~${formatINR(targetProjectCost)})।`,
          gu: `મૂડી ઓછી છે: સામાન્ય રીતે ${formatINR(cat.minInvestment)} ખર્ચ જોઈએ (હાલ ~${formatINR(targetProjectCost)}).`,
        }
      : {
          en: `Budget exceeds typical village scale (${formatINR(cat.maxInvestment)}) — keep surplus as working capital reserve.`,
          hi: `आपका बजट सामान्य ग्रामीण आकार (${formatINR(cat.maxInvestment)}) से अधिक है — अतिरिक्त राशि कार्यशील पूंजी में रखें।`,
          gu: `બજેટ સામાન્ય ગામ કક્ષા (${formatINR(cat.maxInvestment)}) થી વધુ છે — વધારાની રકમ કાર્યશીલ મૂડીમાં રાખો.`,
        };

    return {
      categoryId: cat.id,
      slug: cat.slug,
      name: cat.name,
      businessTitle: sample.name,
      imagePath: cat.imagePath,
      fitScore: score,
      bucket,
      scoreBreakdown: {
        demand: demandPts,
        competition: competitionPts,
        budget: budgetPts,
        location: locationPts,
        distribution: distributionPts,
        operations: operationsPts,
      },
      estimatedProjectCost: Math.min(Math.max(targetProjectCost, cat.minInvestment), cat.maxInvestment),
      recommendedLoan: loanSummary.potentialLoan,
      schemeCode: loanSummary.scheme.code,
      investmentRange: { min: cat.minInvestment, max: cat.maxInvestment },
      demandIndicator: cat.demandLevel,
      competitionIndicator: cat.competitionLevel,
      seasonalityRisk: cat.seasonalityRisk,
      localNeed: meta.localNeed,
      customerGroups: meta.customerGroups,
      budgetSufficiency,
      infrastructureNeeded: meta.infra,
      skillsRequired: meta.skills,
      majorLimitations: meta.limitation,
      advantages: sample.advantages,
      risks: sample.risks,
      needsVerification: [
        {
          hi: 'अपने 5–10 किमी दायरे में वास्तविक ग्राहक भीड़ और मौजूदा दुकानों की गिनती करें।',
          gu: 'તમારા 5–10 કિમી વિસ્તારમાં સાચી ગ્રાહક ભીડ અને હાલની દુકાનો ગણો.',
          en: 'Verify actual footfall and nearby unmapped competitors within 5–10 km.',
        },
        {
          hi: 'बैंक या एजेंसी से पात्रता और मोरेटोरियम ब्याज नियम की पुष्टि करें।',
          gu: 'બેંક કે એજન્સી પાસેથી પાત્રતા અને મોરેટોરિયમ વ્યાજ નિયમ ચકાસો.',
          en: 'Confirm official scheme eligibility and moratorium interest terms with your bank.',
        },
      ],
      reason: {
        hi: fitsBudget
          ? `${input.locationName || 'आपके क्षेत्र'} में आपके ${formatINR(margin || 10000)} योगदान (लगभग ${formatINR(targetProjectCost)} परियोजना लागत) के साथ यह विकल्प उपयुक्त है। मांग ${cat.demandLevel === 'HIGH' ? 'अधिक' : 'मध्यम'} और प्रतिस्पर्धा ${cat.competitionLevel === 'LOW' ? 'कम' : cat.competitionLevel === 'HIGH' ? 'अधिक' : 'मध्यम'} मानी जाती है।`
          : `इस व्यवसाय के लिए सामान्यतः कम से कम ${formatINR(cat.minInvestment)} परियोजना लागत की योजना रहती है।`,
        gu: fitsBudget
          ? `${input.locationName || 'તમારા વિસ્તાર'} માં તમારા ${formatINR(margin || 10000)} યોગદાન (~${formatINR(targetProjectCost)} પ્રોજેક્ટ ખર્ચ) માટે આ વિકલ્પ યોગ્ય છે.`
          : `આ વ્યવસાય માટે સામાન્ય રીતે ઓછામાં ઓછા ${formatINR(cat.minInvestment)} ખર્ચની જરૂર રહે છે.`,
        en: fitsBudget
          ? `Well-matched to your ${formatINR(margin || 10000)} margin (~${formatINR(targetProjectCost)} project cost). Typical rural demand is ${cat.demandLevel.toLowerCase()} with ${cat.competitionLevel.toLowerCase()} competition (estimate — verify locally).`
          : `Typically needs at least ${formatINR(cat.minInvestment)} project cost; consider starting smaller or building additional margin.`,
      },
      defaults: {
        dailyCustomers: cat.defaultDailyCustomers,
        sellingPrice: cat.defaultSellingPrice,
        unitCost: cat.defaultUnitCost,
        monthlyFixed: cat.defaultMonthlyFixed,
      },
      sourceType: cat.sourceType,
      sourceLabel: cat.sourceLabel,
      sourceDate: cat.sourceDate,
    };
  });

  scored.sort((a, b) => b.fitScore - a.fitScore);

  return {
    recommendations: scored,
    buckets: {
      suitable: scored.filter((r) => r.bucket === 'SUITABLE'),
      needsVerification: scored.filter((r) => r.bucket === 'NEEDS_VERIFICATION'),
      highRisk: scored.filter((r) => r.bucket === 'HIGH_RISK'),
    },
    scoringMethodology: {
      weights: [
        { key: 'demand', max: 25, en: 'Local Demand', hi: 'स्थानीय मांग', gu: 'સ્થાનિક માંગ' },
        { key: 'competition', max: 20, en: 'Competition Balance', hi: 'प्रतिस्पर्धा संतुलन', gu: 'હરીફાઈ સંતુલન' },
        { key: 'budget', max: 20, en: 'Budget Suitability', hi: 'बजट अनुकूलता', gu: 'બજેટ યોગ્યતા' },
        { key: 'location', max: 15, en: 'Location & Space Fit', hi: 'स्थान व जगह', gu: 'સ્થળ અને જગ્યા' },
        { key: 'distribution', max: 10, en: 'Distribution Potential', hi: 'वितरण क्षमता', gu: 'વિતરણ ક્ષમતા' },
        { key: 'operations', max: 10, en: 'Operational Feasibility', hi: 'संचालन सरलता', gu: 'સંચાલન સરળતા' },
      ],
      note: {
        en: 'This suitability score (out of 100) compares factors transparently — it is NOT a probability or guarantee of business success.',
        hi: 'यह उपयुक्तता स्कोर (100 में से) विभिन्न कारकों की पारदर्शी तुलना है — यह सफलता की गारंटी या संभावना नहीं है।',
        gu: 'આ યોગ્યતા સ્કોર (100 માંથી) વિવિધ પરિબળોની સરખામણી છે — તે સફળતાની ગેરંટી નથી.',
      },
    },
    loanSummary,
    locationMeta,
    dataNotice: {
      hi: 'ये सुझाव आपके द्वारा दी गई जानकारी और अनुमानित ग्रामीण MSME मॉडल पर आधारित हैं — किसी स्थानीय मांग की गारंटी नहीं।',
      gu: 'આ સૂચનો તમારી માહિતી અને અંદાજિત ગ્રામીણ MSME મોડલ પર આધારિત છે — કોઈ સ્થાનિક માંગની ગેરંટી નથી.',
      en: 'Recommendations combine your inputs with indicative rural MSME benchmarks (not guaranteed local demand or profits).',
    },
  };
}

export interface LiveCompetitorItem {
  id: string;
  name: string;
  category: string;
  address?: string;
  lat: number;
  lng: number;
  distanceKm: number; // Straight-line Haversine distance
  markerType: 'COMPETITOR' | 'SETTLEMENT' | 'DISTRIBUTION';
  sourceType: DataSourceType;
  sourceLabel: string;
}

function getOverpassFilterForCategory(slug: string): string {
  switch (slug) {
    case 'dairy':
      return '["shop"~"dairy|farm|milk"]';
    case 'grocery':
      return '["shop"~"convenience|general|supermarket|department_store|greengrocer"]';
    case 'tailoring':
      return '["shop"~"tailor|clothes|fabric|fashion"]';
    case 'food-processing':
      return '["shop"~"bakery|spices|confectionery|food|butcher|deli"]';
    case 'agriculture':
      return '["shop"~"agrarian|farm|greengrocer|garden_centre|seeds"]';
    case 'poultry':
      return '["shop"~"butcher|farm|food"]';
    case 'mobile-repair':
      return '["shop"~"mobile_phone|electronics|computer|repair"]';
    case 'manufacturing':
      return '["craft|industrial"]';
    case 'retail':
      return '["shop"~"clothes|shoes|houseware|hardware|variety_store|gift"]';
    case 'transport-delivery':
      return '["amenity"~"bus_station|marketplace|taxi"]';
    default:
      return '["shop"~"stationery|copyshop|hairdresser|beauty|laundry|repair"]';
  }
}

export async function fetchVerifiedOSMCompetitors(
  lat: number,
  lng: number,
  radiusKm: number,
  businessSlug?: string
): Promise<{
  status: 'LIVE_OSM_DATA' | 'UNAVAILABLE_OR_OFFLINE';
  competitors: LiveCompetitorItem[];
  settlements: LiveCompetitorItem[];
  distributionPoints: LiveCompetitorItem[];
  message: { hi: string; gu: string; en: string };
  coverageNotice: { hi: string; gu: string; en: string };
  sourceDate: string;
}> {
  const coverageNotice = {
    hi: 'ये उपलब्ध नक्शा डेटा (OpenStreetMap) में मिली दुकानें हैं। कई स्थानीय दुकानें ऑनलाइन मैप पर दर्ज नहीं होतीं। दूरियाँ सीधी रेखा (straight-line) में हैं, सड़क दूरी नहीं।',
    gu: 'આ ઉપલબ્ધ નકશા ડેટા (OpenStreetMap) માં મળેલી દુકાનો છે. ઘણી સ્થાનિક દુકાનો ઓનલાઈન નથી હોતી. અંતર સીધી રેખાનું છે, રસ્તાનું અંતર નથી.',
    en: 'These are businesses found in available map data. Some local businesses may not be listed. Distances are straight-line (Haversine), not road travel distance.',
  };

  if (!env.enableLiveOverpass) {
    return {
      status: 'UNAVAILABLE_OR_OFFLINE',
      competitors: [],
      settlements: [],
      distributionPoints: [],
      message: {
        hi: 'लाइव OpenStreetMap खोज बंद है। कृपया नीचे स्थानीय दुकानें स्वयं जोड़ें।',
        gu: 'લાઈવ OpenStreetMap શોધ બંધ છે. કૃપા કરીને નીચે સ્થાનિક દુકાનો જાતે ઉમેરો.',
        en: 'Live OpenStreetMap lookup is disabled. Add observed local competitors manually below.',
      },
      coverageNotice,
      sourceDate: DATA_REFERENCE_DATE,
    };
  }

  const boundedRadiusKm = Math.min(10, Math.max(5, Math.round(radiusKm || 7)));
  const radiusMeters = boundedRadiusKm * 1000;
  const shopFilter = getOverpassFilterForCategory(businessSlug || 'dairy');

  const query = `[out:json][timeout:7];(node${shopFilter}(around:${radiusMeters},${lat},${lng});way${shopFilter}(around:${radiusMeters},${lat},${lng});node["place"~"village|town|hamlet"](around:${radiusMeters},${lat},${lng});node["amenity"~"marketplace|bus_station"](around:${radiusMeters},${lat},${lng}););out center 40;`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const resp = await fetch(env.overpassApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) throw new Error(`Overpass HTTP ${resp.status}`);

    const json = (await resp.json()) as {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const competitors: LiveCompetitorItem[] = [];
    const settlements: LiveCompetitorItem[] = [];
    const distributionPoints: LiveCompetitorItem[] = [];

    for (const el of json.elements || []) {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      const tags = el.tags || {};
      const name = tags.name;
      if (!elLat || !elLng || !name) continue;
      const dist = calculateHaversineKm(lat, lng, elLat, elLng);
      const addr = [tags['addr:street'], tags['addr:village'], tags['addr:city']].filter(Boolean).join(', ');

      if (tags.place) {
        settlements.push({
          id: `osm-place-${el.id}`,
          name,
          category: tags.place,
          lat: elLat,
          lng: elLng,
          distanceKm: dist,
          markerType: 'SETTLEMENT',
          sourceType: 'OFFICIAL_PUBLIC_DATASET',
          sourceLabel: 'OpenStreetMap settlement',
        });
      } else if (tags.amenity === 'marketplace' || tags.amenity === 'bus_station') {
        distributionPoints.push({
          id: `osm-hub-${el.id}`,
          name,
          category: tags.amenity,
          lat: elLat,
          lng: elLng,
          distanceKm: dist,
          markerType: 'DISTRIBUTION',
          sourceType: 'VERIFIED_BUSINESS_DIRECTORY',
          sourceLabel: 'OpenStreetMap distribution hub',
        });
      } else {
        competitors.push({
          id: `osm-${el.type}-${el.id}`,
          name,
          category: tags.shop || tags.craft || tags.industrial || 'business',
          address: addr || undefined,
          lat: elLat,
          lng: elLng,
          distanceKm: dist,
          markerType: 'COMPETITOR',
          sourceType: 'VERIFIED_BUSINESS_DIRECTORY',
          sourceLabel: 'OpenStreetMap (Overpass API)',
        });
      }
    }

    competitors.sort((a, b) => a.distanceKm - b.distanceKm);
    settlements.sort((a, b) => a.distanceKm - b.distanceKm);
    distributionPoints.sort((a, b) => a.distanceKm - b.distanceKm);

    return {
      status: 'LIVE_OSM_DATA',
      competitors: competitors.slice(0, 20),
      settlements: settlements.slice(0, 12),
      distributionPoints: distributionPoints.slice(0, 10),
      message:
        competitors.length > 0
          ? {
              hi: `OpenStreetMap में ${boundedRadiusKm} किमी के दायरे में इस श्रेणी की ${competitors.length} दुकानें मिलीं।`,
              gu: `OpenStreetMap પર ${boundedRadiusKm} કિમી વિસ્તારમાં આ શ્રેણીની ${competitors.length} દુકાનો મળી.`,
              en: `Found ${competitors.length} category-relevant listings in OpenStreetMap within ${boundedRadiusKm} km.`,
            }
          : {
              hi: `OpenStreetMap पर ${boundedRadiusKm} किमी में इस श्रेणी की कोई नामित दुकान नहीं मिली। प्रत्यक्ष बाजार सर्वेक्षण ज़रूर करें।`,
              gu: `OpenStreetMap પર ${boundedRadiusKm} કિમીમાં આ શ્રેણીની કોઈ દુકાન મળી નથી. સ્થાનિક સર્વે કરો.`,
              en: `No named category-relevant listings found in OpenStreetMap within ${boundedRadiusKm} km. Verify locally in person.`,
            },
      coverageNotice,
      sourceDate: new Date().toISOString().slice(0, 10),
    };
  } catch {
    return {
      status: 'UNAVAILABLE_OR_OFFLINE',
      competitors: [],
      settlements: [],
      distributionPoints: [],
      message: {
        hi: 'इस समय लाइव OpenStreetMap डेटा उपलब्ध नहीं हो सका। हम कोई नकली दुकान सूची नहीं दिखाते।',
        gu: 'આ સમયે લાઈવ OpenStreetMap ડેટા ઉપલબ્ધ નથી. અમે કોઈ નકલી યાદી બનાવતા નથી.',
        en: 'Live OpenStreetMap directory data could not be reached right now. Zero fake competitors are generated.',
      },
      coverageNotice,
      sourceDate: DATA_REFERENCE_DATE,
    };
  }
}

export async function analyzeLocalMarket(input: {
  locationName: string;
  radiusKm: number;
  businessSlug: string;
  latitude?: number;
  longitude?: number;
  state?: string;
  district?: string;
  availableMargin?: number;
  manualCompetitorCount?: number;
  manualHouseholds?: number;
  participationOverridePct?: number;
  monthlyConsumptionOverride?: number;
  hasSpace?: boolean;
}) {
  const radiusKm = Math.min(10, Math.max(5, Math.round(Number(input.radiusKm) || 7)));
  const cat = BUSINESS_CATEGORIES.find((c) => c.slug === input.businessSlug) || BUSINESS_CATEGORIES[0];
  const resolved = resolveCoordinates(input.locationName);
  const lat = input.latitude ?? resolved.lat;
  const lng = input.longitude ?? resolved.lng;
  const state = input.state || resolved.state;
  const district = input.district || resolved.district;

  const margin = Math.max(0, Number(input.availableMargin) || 100000);
  const loanInfo = calculateLoanDetails({ availableMargin: margin });
  const projectCost = loanInfo.projectCost;
  const budgetTier: 'MICRO' | 'SMALL' | 'LARGE' =
    projectCost <= 140000 ? 'MICRO' : projectCost <= 1000000 ? 'SMALL' : 'LARGE';

  const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)},${radiusKm},${cat.slug},${budgetTier},${input.manualCompetitorCount || 0}`;
  const hit = marketCache.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return { ...hit.data, fromCache: true };
  }

  const osmResult = await fetchVerifiedOSMCompetitors(lat, lng, radiusKm, cat.slug);
  const areaSqKm = Math.round(Math.PI * radiusKm * radiusKm * 10) / 10;
  const demo = resolveDemographicBaseline(district, state);

  // Conservative rural consumer base estimation from official Census 2011 density baseline
  const estTotalPopulation = Math.round(areaSqKm * demo.densityPerSqKm * 0.72); // 0.72 avoids over-counting uninhabited farmland/water
  const estHouseholdsCensus = Math.round(estTotalPopulation / 4.8);
  const usingManualHouseholds = Boolean(input.manualHouseholds && input.manualHouseholds > 0);
  const estHouseholds = usingManualHouseholds ? Math.round(input.manualHouseholds!) : estHouseholdsCensus;
  const totalKnownCompetitors = osmResult.competitors.length + (Number(input.manualCompetitorCount) || 0);
  const customerSegmentation = buildCustomerSegmentation({
    businessSlug: cat.slug,
    households: estHouseholds,
    householdSource: usingManualHouseholds ? 'USER_PROVIDED' : 'HISTORICAL_DATA',
    participationOverridePct: input.participationOverridePct,
    monthlyConsumptionOverride: input.monthlyConsumptionOverride,
  });
  const opportunityAnalysis = scoreBusinessOpportunity({
    cat,
    availableMargin: margin,
    district,
    state,
    mappedCompetitorCount: osmResult.competitors.length,
    manualCompetitorCount: Number(input.manualCompetitorCount) || 0,
    settlementCount: osmResult.settlements.length,
    hasSpace: input.hasSpace ?? true,
    osmAvailable: osmResult.status === 'LIVE_OSM_DATA',
  });
  const top3Opportunities = getTop3OpportunitiesForLocation({
    availableMargin: margin,
    district,
    state,
    hasSpace: input.hasSpace ?? true,
    mappedCompetitorCount: osmResult.competitors.length,
    manualCompetitorCount: Number(input.manualCompetitorCount) || 0,
    settlementCount: osmResult.settlements.length,
    osmAvailable: osmResult.status === 'LIVE_OSM_DATA',
  });
  const competitorsPer10k =
    estTotalPopulation > 0 ? Math.round((totalKnownCompetitors / estTotalPopulation) * 10000 * 10) / 10 : 0;
  const densityLevel: 'LOW' | 'MEDIUM' | 'HIGH' =
    competitorsPer10k < 1.5 ? 'LOW' : competitorsPer10k <= 4 ? 'MEDIUM' : 'HIGH';

  // Regional purchasing-power adjusted optimal pricing & indicative local market value
  const mult = demo.pricingMultiplier;
  const optimalSellingPrice = Math.round(cat.defaultSellingPrice * mult);
  const economyPrice = Math.round(optimalSellingPrice * 0.88);
  const valueAddPrice = Math.round(optimalSellingPrice * 1.15);
  const adjustedUnitCost = Math.round(cat.defaultUnitCost * (0.94 + 0.06 * mult));
  const adjustedMarginPct =
    optimalSellingPrice > 0 ? Math.round(((optimalSellingPrice - adjustedUnitCost) / optimalSellingPrice) * 100) : 0;
  // Indicative monthly market value assuming modest 3%–8% household reach depending on business type
  const estReachFactor = cat.demandLevel === 'HIGH' ? 0.06 : 0.03;
  const estMonthlyMarketValue = Math.round(estHouseholds * estReachFactor * optimalSellingPrice * 4);

  const singleBuyerWarning = {
    hi: ['dairy', 'poultry', 'agriculture', 'food-processing', 'manufacturing'].includes(cat.slug)
      ? 'एक ही खरीदार पर निर्भरता का जोखिम: केवल 1 डेयरी/थोक व्यापारी/ठेकेदार पर निर्भर न रहें — कम से कम 3–4 खरीदार या सीधी बिक्री चैनल बनाएं।'
      : 'उधार (क्रेडिट) व बड़े ग्राहक पर निर्भरता: आय केवल कुछ नियमित ग्राहकों पर निर्भर हो सकती है, इसलिए विविध ग्राहक वर्ग रखें।',
    gu: ['dairy', 'poultry', 'agriculture', 'food-processing', 'manufacturing'].includes(cat.slug)
      ? 'એક જ ખરીદનાર પર નિર્ભરતાનું જોખમ: માત્ર 1 જથ્થાબંધ વેપારી કે કોન્ટ્રાક્ટર પર નિર્ભર ન રહો — ઓછામાં ઓછા 3–4 ખરીદનારા રાખો.'
      : 'ઉધારી અને મર્યાદિત ગ્રાહકો પર નિર્ભરતાનું જોખમ — અલગ અલગ ગ્રાહક વર્ગ સુધી પહોંચો.',
    en: ['dairy', 'poultry', 'agriculture', 'food-processing', 'manufacturing'].includes(cat.slug)
      ? 'Single-buyer dependency risk: Avoid relying on a single wholesaler, hotel, cooperative or contractor — diversify across at least 3–4 buyers or direct retail.'
      : 'Customer concentration risk: Keep a healthy mix of daily walk-in buyers rather than relying on a few credit accounts.',
  };

  // Budget-tier tailored SWOT analysis
  const budgetSwotWeakness =
    budgetTier === 'MICRO'
      ? {
          hi: `छोटा बजट (${formatINR(projectCost)}): थोक खरीद की छूट सीमित और शुरुआती कार्यशील पूंजी कम हो सकती है।`,
          gu: `નાનું બજેટ (${formatINR(projectCost)}): જથ્થાબંધ ખરીદીમાં ડિસ્કાઉન્ટ ઓછું અને કાર્યશીલ મૂડી મર્યાદિત હોઈ શકે.`,
          en: `Micro budget (${formatINR(projectCost)}): Limited bulk-purchase discounts and thin cash cushion — avoid credit sales.`,
        }
      : budgetTier === 'SMALL'
      ? {
          hi: `मध्यम बजट (${formatINR(projectCost)}): किराया, बिजली और तिमाही लोन किस्त (${formatINR(loanInfo.quarterlyInstallment)}) का नियमित संतुलन ज़रूरी है।`,
          gu: `મધ્યમ બજેટ (${formatINR(projectCost)}): ભાડું, વીજળી અને ત્રિમાસિક હપ્તા (${formatINR(loanInfo.quarterlyInstallment)}) નું નિયમિત સંતુલન જરૂરી છે.`,
          en: `Small enterprise budget (${formatINR(projectCost)}): Must balance fixed overheads with quarterly EMI (${formatINR(loanInfo.quarterlyInstallment)}).`,
        }
      : {
          hi: `बड़ा बजट (${formatINR(projectCost)}): अधिक कार्यशील पूंजी, कर्मचारी प्रबंधन और पक्के थोक खरीदारों की अनिवार्यता।`,
          gu: `મોટું બજેટ (${formatINR(projectCost)}): વધુ કાર્યશીલ મૂડી, કર્મચારી સંચાલન અને પાક્કા ખરીદનારા જરૂરી.`,
          en: `Larger budget (${formatINR(projectCost)}): Higher fixed costs, staff management and need for confirmed bulk buyers before scaling.`,
        };

  const budgetSwotOpportunity =
    budgetTier === 'MICRO'
      ? {
          hi: `माइक्रो फाइनेंस (6.5% वार्षिक, 3 वर्ष) कम ब्याज पर शुरुआत का बेहतर विकल्प (पात्रता अनुसार)।`,
          gu: `માઈક્રો ફાઈનાન્સ (6.5% વાર્ષિક, 3 વર્ષ) ઓછા વ્યાજે શરૂઆત માટે યોગ્ય (પાત્રતા મુજબ).`,
          en: `Micro Finance (6.5% p.a., 3 yrs) offers lower interest for small units (subject to eligibility).`,
        }
      : {
          hi: `टर्म लोन (8% वार्षिक, 7 वर्ष) लंबी अवधि में बड़े उपकरण व आसपास के गाँवों तक विस्तार में सहायक (पात्रता अनुसार)।`,
          gu: `ટર્મ લોન (8% વાર્ષિક, 7 વર્ષ) લાંબી મુદતમાં સાધનો અને આસપાસના ગામોમાં વિસ્તરણ માટે મદદરૂપ.`,
          en: `Term Loan (8% p.a., 7 yrs) supports equipment investment and reaching nearby villages (subject to eligibility).`,
        };

  const scaGuidance = getScaGuidanceForState(state);
  const manualCount = Number(input.manualCompetitorCount) || 0;
  const osmCount = osmResult.competitors.length;
  const lastCheckedAt = new Date().toISOString();

  // Detailed Location-Specific, Budget-Specific SWOT Report
  // Every point carries title, explanation, basis/assumption, confidence, and suggested action.
  const detailedSwot = {
    strengths: [
      {
        title: {
          en: `Local community fit in ${district}`,
          hi: `${district} में स्थानीय पहचान व भरोसा`,
          gu: `${district} માં સ્થાનિક ઓળખાણ અને વિશ્વાસ`,
        },
        explanation: {
          en: `${cat.name.en} serves ${cat.demandLevel.toLowerCase()} everyday demand across ~${estHouseholds.toLocaleString('en-IN')} est. households in ${radiusKm} km.`,
          hi: `${radiusKm} किमी दायरे के ~${estHouseholds.toLocaleString('en-IN')} अनुमानित परिवारों में ${cat.name.hi} की ${cat.demandLevel === 'HIGH' ? 'अधिक' : 'मध्यम'} मांग रहती है।`,
          gu: `${radiusKm} કિમીના ~${estHouseholds.toLocaleString('en-IN')} અંદાજિત પરિવારોમાં ${cat.name.gu} ની ${cat.demandLevel === 'HIGH' ? 'વધુ' : 'મધ્યમ'} માંગ રહે છે.`,
        },
        basis: {
          en: `Census 2011 ${demo.level.toLowerCase()} density baseline (${demo.densityPerSqKm}/sq km) × ${radiusKm} km radius.`,
          hi: `Census 2011 ${demo.level === 'DISTRICT' ? 'जिला' : 'राज्य'} घनत्व (${demo.densityPerSqKm}/वर्ग किमी) × ${radiusKm} किमी दायरा।`,
          gu: `Census 2011 ઘનતા (${demo.densityPerSqKm}/ચો.કિમી) × ${radiusKm} કિમી વિસ્તાર.`,
        },
        confidence: demo.level === 'DISTRICT' ? ('MEDIUM' as const) : ('LOW' as const),
        action: {
          en: 'Speak to 10 households in the nearest two lanes to confirm what they buy weekly.',
          hi: 'सबसे नज़दीकी 10 परिवारों से पूछकर पुष्टि करें कि वे हफ्ते में क्या खरीदते हैं।',
          gu: 'નજીકના 10 પરિવારોને પૂછીને ચકાસો કે તેઓ અઠવાડિયામાં શું ખરીદે છે.',
        },
      },
      {
        title: {
          en: input.hasSpace ? 'Existing workspace lowers fixed costs' : 'Lean rural overhead potential',
          hi: input.hasSpace ? 'उपलब्ध जगह से किराए की बचत' : 'कम ग्रामीण किराया खर्च',
          gu: input.hasSpace ? 'ઉપલબ્ધ જગ્યાથી ભાડાની બચત' : 'ઓછો ગ્રામીણ ભાડા ખર્ચ',
        },
        explanation: {
          en: input.hasSpace
            ? `Having your own room/shop reduces monthly rent burn and protects cash flow for ${formatINR(projectCost)} ${budgetTier} setup.`
            : `Rural rents are lower than cities, though you should budget rent + deposit before committing ${formatINR(projectCost)}.`,
          hi: input.hasSpace
            ? `अपनी जगह होने से हर महीने किराया बचता है और ${formatINR(projectCost)} की योजना सुरक्षित रहती है।`
            : `ग्रामीण किराया शहर से कम है, पर ${formatINR(projectCost)} बजट में किराया व डिपॉज़िट पहले जोड़ लें।`,
          gu: input.hasSpace
            ? `પોતાની જગ્યા હોવાથી માસિક ભાડું બચે છે અને ${formatINR(projectCost)} નું બજેટ સુરક્ષિત રહે છે.`
            : `ગામડામાં ભાડું ઓછું હોય છે, પરંતુ ${formatINR(projectCost)} બજેટમાં ભાડું અગાઉથી ગણો.`,
        },
        basis: {
          en: `User input (space available: ${input.hasSpace ? 'Yes' : 'No'}) & ${budgetTier} tier.`,
          hi: `आपकी जानकारी (जगह: ${input.hasSpace ? 'हाँ' : 'नहीं'}) एवं ${budgetTier} बजट।`,
          gu: `તમારી માહિતી (જગ્યા: ${input.hasSpace ? 'હા' : 'ના'}) અને ${budgetTier} બજેટ.`,
        },
        confidence: 'HIGH' as const,
        action: {
          en: input.hasSpace ? 'Check water, electricity point & clean signage before opening.' : 'Compare 2–3 low-rent road-facing spots near the bus stand or chowk.',
          hi: input.hasSpace ? 'खुलने से पहले बिजली, पानी और साफ़ बोर्ड की व्यवस्था कर लें।' : 'बस स्टैंड या चौक के पास 2–3 कम किराए वाली जगह देखें।',
          gu: input.hasSpace ? 'શરૂ કરતાં પહેલા વીજળી, પાણી અને બોર્ડની વ્યવસ્થા કરો.' : 'બસ સ્ટેન્ડ કે ચોક પાસે 2–3 ઓછા ભાડાની જગ્યાઓ તપાસો.',
        },
      },
    ],
    weaknesses: [
      {
        title: {
          en: `${budgetTier} budget constraint (${formatINR(projectCost)})`,
          hi: `${budgetTier} बजट की सीमा (${formatINR(projectCost)})`,
          gu: `${budgetTier} બજેટની મર્યાદા (${formatINR(projectCost)})`,
        },
        explanation: budgetSwotWeakness,
        basis: {
          en: `Calculated from margin ${formatINR(margin)} under 10:90 funding model (${loanInfo.scheme.code}).`,
          hi: `आपके योगदान ${formatINR(margin)} पर 10:90 नियम से गणना।`,
          gu: `તમારા યોગદાન ${formatINR(margin)} પર 10:90 નિયમથી ગણતરી.`,
        },
        confidence: 'HIGH' as const,
        action: {
          en: 'Start with fast-moving core items only; keep 2 months of operating cash untouched.',
          hi: 'शुरुआत में केवल तेज़ी से बिकने वाला ज़रूरी माल ही रखें और 2 माह का खर्च सुरक्षित रखें।',
          gu: 'શરૂઆતમાં માત્ર ઝડપથી વેચાતો જરૂરી માલ જ રાખો અને 2 મહિનાની રોકડ અલગ રાખો.',
        },
      },
      {
        title: {
          en: 'Operational learning curve & working capital',
          hi: 'शुरुआती अनुभव व कार्यशील पूंजी की चुनौती',
          gu: 'શરૂઆતનો અનુભવ અને કાર્યશીલ મૂડીની જરૂર',
        },
        explanation: cat.sampleBusinesses[0].risks[0],
        basis: {
          en: 'General rural micro-enterprise benchmark (verify personally).',
          hi: 'ग्रामीण सूक्ष्म उद्यम बेंचमार्क (व्यक्तिगत रूप से जाँचें)।',
          gu: 'ગ્રામીણ નાના ઉદ્યોગનો સામાન્ય આધાર.',
        },
        confidence: 'MEDIUM' as const,
        action: {
          en: 'Record every daily sale & expense in a notebook or UPI ledger from Day 1.',
          hi: 'पहले दिन से हर रोज़ की बिक्री और खर्च डायरी या UPI रिकॉर्ड में लिखें।',
          gu: 'પહેલા દિવસથી જ રોજનું વેચાણ અને ખર્ચ ડાયરીમાં લખો.',
        },
      },
    ],
    opportunities: [
      {
        title: {
          en: densityLevel === 'LOW' ? `Low mapped density (${competitorsPer10k}/10k residents)` : 'Service & digital differentiation',
          hi: densityLevel === 'LOW' ? `कम दर्ज प्रतिस्पर्धा (${competitorsPer10k}/10k लोग)` : 'सेवा, पैकिंग व UPI से बढ़त',
          gu: densityLevel === 'LOW' ? `ઓછી નોંધાયેલી હરીફાઈ (${competitorsPer10k}/10k લોકો)` : 'સેવા, પેકિંગ અને UPI થી અલગ ઓળખ',
        },
        explanation: {
          en: `${osmCount} mapped OSM + ${manualCount} user-added business(es) across ${osmResult.settlements.length || 'nearby'} settlements. Potential gap for reliable hours, clean packaging & UPI.`,
          hi: `${osmCount} मैप पर दर्ज + ${manualCount} आपकी जोड़ी दुकानें मिलीं। समयबद्ध सेवा, साफ़ पैकिंग व UPI से अच्छा अवसर बन सकता है।`,
          gu: `${osmCount} નકશા પર + ${manualCount} તમે ઉમેરેલી દુકાનો મળી. સમયસર સેવા અને UPI થી સારી તક મળી શકે.`,
        },
        basis: {
          en: osmResult.status === 'LIVE_OSM_DATA' ? 'OpenStreetMap live snapshot + user entries (not exhaustive).' : 'Conservative estimate (OSM offline).',
          hi: osmResult.status === 'LIVE_OSM_DATA' ? 'OpenStreetMap लाइव डेटा + आपकी जानकारी (अपूर्ण हो सकता है)।' : 'अनुमान (ऑनलाइन मैप अनुपलब्ध)।',
          gu: osmResult.status === 'LIVE_OSM_DATA' ? 'OpenStreetMap ડેટા + તમારી માહિતી.' : 'અંદાજ (લાઈવ નકશો ઉપલબ્ધ નથી).',
        },
        confidence: osmResult.status === 'LIVE_OSM_DATA' ? ('MEDIUM' as const) : ('LOW' as const),
        action: {
          en: 'Offer fixed fair pricing, WhatsApp pre-orders & delivery to nearby hamlets.',
          hi: 'निश्चित उचित दाम, WhatsApp ऑर्डर और पास के मजरों में डिलीवरी शुरू करें।',
          gu: 'નિશ્ચિત વાજબી ભાવ, WhatsApp ઓર્ડર અને નજીકના ગામોમાં ડિલિવરી આપો.',
        },
      },
      {
        title: {
          en: `Concessional ${loanInfo.scheme.code === 'MICRO_FINANCE' ? 'Micro Finance (6.5%)' : 'Term Loan (8%)'} access`,
          hi: `रियायती ${loanInfo.scheme.code === 'MICRO_FINANCE' ? 'माइक्रो फाइनेंस (6.5%)' : 'टर्म लोन (8%)'} योजना`,
          gu: `રાહત દરે ${loanInfo.scheme.code === 'MICRO_FINANCE' ? 'માઈક્રો ફાઈનાન્સ (6.5%)' : 'ટર્મ લોન (8%)'} યોજના`,
        },
        explanation: budgetSwotOpportunity,
        basis: {
          en: `Concessional scheme tiers (${loanInfo.scheme.annualInterestRate}% p.a., ${loanInfo.scheme.tenureYears} yrs, ${loanInfo.scheme.moratoriumMonths}-mo moratorium).`,
          hi: `रियायती योजना नियम (${loanInfo.scheme.annualInterestRate}% ब्याज, ${loanInfo.scheme.tenureYears} वर्ष, ${loanInfo.scheme.moratoriumMonths} माह छूट)।`,
          gu: `રાહત દરે યોજના નિયમો (${loanInfo.scheme.annualInterestRate}% વ્યાજ, ${loanInfo.scheme.tenureYears} વર્ષ, ${loanInfo.scheme.moratoriumMonths} મહિના છૂટ).`,
        },
        confidence: 'HIGH' as const,
        action: {
          en: `Visit ${state} SCA/DIC with this report to verify exact eligibility and documents.`,
          hi: `पात्रता और दस्तावेज़ की पुष्टि के लिए इस रिपोर्ट सहित ${state} के SCA/DIC में जाएं।`,
          gu: `પાત્રતા અને દસ્તાવેજો ચકાસવા આ રિપોર્ટ સાથે ${state} ના SCA/DIC ની મુલાકાત લો.`,
        },
      },
    ],
    threats: [
      {
        title: {
          en: 'Customer concentration / single-buyer risk',
          hi: 'सीमित ग्राहकों या उधारी का खतरा',
          gu: 'મર્યાદિત ગ્રાહકો અથવા ઉધારીનું જોખમ',
        },
        explanation: singleBuyerWarning,
        basis: {
          en: `Category risk profile (${cat.slug}).`,
          hi: `व्यवसाय श्रेणी जोखिम (${cat.name.hi})।`,
          gu: `વ્યવસાય શ્રેણી જોખમ (${cat.name.gu}).`,
        },
        confidence: 'MEDIUM' as const,
        action: {
          en: 'Never give more than 10% of monthly stock on informal credit; keep 3+ buyer channels.',
          hi: 'मासिक स्टॉक का 10% से अधिक उधार न दें; कम से कम 3 बिक्री माध्यम रखें।',
          gu: 'માસિક સ્ટોકનો 10% થી વધુ ઉધાર ન આપો; ઓછામાં ઓછા 3 ખરીદનાર રાખો.',
        },
      },
      {
        title: {
          en: `Seasonal demand (${cat.seasonalityRisk}) & price swings`,
          hi: `मौसमी मांग (${cat.seasonalityRisk}) और भाव उतार-चढ़ाव`,
          gu: `મોસમી માંગ (${cat.seasonalityRisk}) અને ભાવમાં ફેરફાર`,
        },
        explanation: {
          en: `Monsoon, harvest cycles, power cuts or raw-material price spikes can tighten monthly cash flow in ${district}.`,
          hi: `${district} में बारिश, फसल चक्र, बिजली कटौती या कच्चे माल की महंगाई से मासिक कमाई प्रभावित हो सकती है।`,
          gu: `${district} માં વરસાદ, પાક ચક્ર, વીજળી કાપ કે કાચા માલની મોંઘવારીથી આવક પર અસર થઈ શકે.`,
        },
        basis: {
          en: `Category seasonality indicator (${cat.seasonalityRisk}) & regional price tier (${demo.purchasingPowerTier}).`,
          hi: `श्रेणी मौसमी स्तर (${cat.seasonalityRisk}) एवं क्षेत्रीय क्रय शक्ति (${demo.purchasingPowerTier})।`,
          gu: `મોસમી સ્તર (${cat.seasonalityRisk}) અને પ્રાદેશિક ખરીદ શક્તિ (${demo.purchasingPowerTier}).`,
        },
        confidence: 'MEDIUM' as const,
        action: {
          en: 'Build a small cash cushion during peak months and keep 2 alternate suppliers.',
          hi: 'अच्छे महीनों में कुछ बचत रखें और कम से कम 2 वैकल्पिक सप्लायर तैयार रखें।',
          gu: 'સારા મહિનાઓમાં બચત કરો અને 2 વૈકલ્પિક સપ્લાયર રાખો.',
        },
      },
    ],
  };

  // All-9 Local Threat Assessment Matrix
  const threatAssessment: Array<{
    id: string;
    label: { en: string; hi: string; gu: string };
    level: 'LOW' | 'MEDIUM' | 'HIGH';
    explanation: { en: string; hi: string; gu: string };
    mitigation: { en: string; hi: string; gu: string };
  }> = [
    {
      id: 'seasonal-demand',
      label: { en: 'Seasonal Demand', hi: 'मौसमी मांग में उतार-चढ़ाव', gu: 'મોસમી માંગમાં ફેરફાર' },
      level: cat.seasonalityRisk,
      explanation: {
        en: cat.seasonalityRisk === 'HIGH' ? 'Sales swing sharply with monsoon, sowing or festival seasons.' : cat.seasonalityRisk === 'MEDIUM' ? 'Moderate peaks around festivals, weddings & school openings.' : 'Daily essential demand stays relatively steady all year.',
        hi: cat.seasonalityRisk === 'HIGH' ? 'बारिश, बुवाई और त्योहारों से बिक्री में बड़ा उतार-चढ़ाव होता है।' : cat.seasonalityRisk === 'MEDIUM' ? 'त्योहार, शादी और स्कूल सत्र में मांग बढ़ती है।' : 'रोज़मर्रा की ज़रूरत होने से साल भर लगभग स्थिर मांग रहती है।',
        gu: cat.seasonalityRisk === 'HIGH' ? 'વરસાદ, વાવેતર અને તહેવારોમાં વેચાણ ખૂબ વધે-ઘટે છે.' : cat.seasonalityRisk === 'MEDIUM' ? 'તહેવારો અને લગ્ન સીઝનમાં માંગ વધે છે.' : 'રોજિંદી જરૂરિયાત હોવાથી આખું વર્ષ સ્થિર માંગ રહે છે.',
      },
      mitigation: {
        en: 'Save surplus in peak months and add complementary off-season items.',
        hi: 'तेज़ सीज़न में बचत करें और ऑफ-सीज़न के लिए सहायक वस्तुएँ जोड़ें।',
        gu: 'સીઝનમાં બચત કરો અને ઓફ-સીઝન માટે સહાયક વસ્તુઓ ઉમેરો.',
      },
    },
    {
      id: 'raw-material',
      label: { en: 'Raw Material Availability', hi: 'कच्चे माल की उपलब्धता', gu: 'કાચા માલની ઉપલબ્ધતા' },
      level: ['dairy', 'food-processing', 'poultry', 'agriculture'].includes(cat.slug) ? 'MEDIUM' : 'LOW',
      explanation: {
        en: 'Quality stock or farm inputs may cost more or run short in off-season.',
        hi: 'सही समय पर अच्छा कच्चा माल या स्टॉक न मिलने से काम रुक सकता है।',
        gu: 'ઓફ-સીઝનમાં સારો કાચો માલ મોંઘો કે ઓછો મળી શકે છે.',
      },
      mitigation: {
        en: 'Tie up with at least 2 nearby wholesalers or mandis ahead of time.',
        hi: 'कम से कम 2 नज़दीकी थोक विक्रेताओं या मंडी से संपर्क रखें।',
        gu: 'ઓછામાં ઓછા 2 નજીકના જથ્થાબંધ વેપારીઓ સાથે જોડાણ રાખો.',
      },
    },
    {
      id: 'transport-supply',
      label: { en: 'Transport & Supply Chain', hi: 'परिवहन और सप्लाई चेन', gu: 'ટ્રાન્સપોર્ટ અને સપ્લાય ચેન' },
      level: osmResult.distributionPoints.length >= 2 ? 'LOW' : 'MEDIUM',
      explanation: {
        en: `Based on ${osmResult.distributionPoints.length} mapped market/bus hubs in ${radiusKm} km; rural roads can slow down in heavy rain.`,
        hi: `${radiusKm} किमी में ${osmResult.distributionPoints.length} दर्ज बाजार/बस हब; बारिश में ढुलाई धीमी हो सकती है।`,
        gu: `${radiusKm} કિમીમાં ${osmResult.distributionPoints.length} નકશા પરના બજાર/બસ હબ; વરસાદમાં પરિવહન ધીમું થઈ શકે.`,
      },
      mitigation: {
        en: 'Plan weekly bulk refills on dry days and store 7–10 days of essentials.',
        hi: 'साफ मौसम में एक साथ स्टॉक मंगवाएं और 7–10 दिन का बैकअप रखें।',
        gu: 'સાફ દિવસોમાં સાપ્તાહિક માલ ભરો અને 7–10 દિવસનો સ્ટોક રાખો.',
      },
    },
    {
      id: 'electricity-infra',
      label: { en: 'Electricity & Infrastructure', hi: 'बिजली और बुनियादी ढाँचा', gu: 'વીજળી અને માળખાકીય સુવિધા' },
      level: ['dairy', 'food-processing', 'poultry', 'mobile-repair', 'manufacturing'].includes(cat.slug) ? 'HIGH' : 'LOW',
      explanation: {
        en: ['dairy', 'food-processing', 'poultry', 'mobile-repair', 'manufacturing'].includes(cat.slug)
          ? 'Power cuts can spoil perishable goods or halt machines completely.'
          : 'Basic lighting, mobile charging & clean floor are sufficient.',
        hi: ['dairy', 'food-processing', 'poultry', 'mobile-repair', 'manufacturing'].includes(cat.slug)
          ? 'बिजली कटने से माल खराब हो सकता है या मशीन रुक सकती है।'
          : 'सामान्य रोशनी और साफ जगह से काम चल जाता है।',
        gu: ['dairy', 'food-processing', 'poultry', 'mobile-repair', 'manufacturing'].includes(cat.slug)
          ? 'વીજળી કાપથી માલ બગડી શકે અથવા મશીન બંધ થઈ શકે.'
          : 'સામાન્ય લાઈટ અને ચોખ્ખી જગ્યાથી કામ ચાલી જાય છે.',
      },
      mitigation: {
        en: 'Budget for an inverter/battery backup or confirm daytime feeder hours locally.',
        hi: 'इनवर्टर/बैटरी बैकअप की व्यवस्था करें या गाँव में बिजली का समय पहले जाँचें।',
        gu: 'ઇન્વર્ટર/બેટરી બેકઅપ રાખો અથવા ગામમાં વીજળીનો સમય તપાસો.',
      },
    },
    {
      id: 'competition',
      label: { en: 'Existing Competition', hi: 'मौजूदा प्रतिस्पर्धा', gu: 'હાલની હરીફાઈ' },
      level: densityLevel,
      explanation: {
        en: `${osmCount} mapped + ${manualCount} user-reported shop(s) (${competitorsPer10k} per 10k est. people). Real count may be higher.`,
        hi: `${osmCount} मैप + ${manualCount} आपकी बताई दुकानें (${competitorsPer10k} प्रति 10k लोग)। असली संख्या इससे अधिक हो सकती है।`,
        gu: `${osmCount} નકશા + ${manualCount} તમે જણાવેલી દુકાનો (${competitorsPer10k} પ્રતિ 10k લોકો).`,
      },
      mitigation: {
        en: 'Win loyalty via clean display, honest weight, fixed rates & doorstep delivery.',
        hi: 'साफ दुकान, सही तौल, निश्चित दाम और घर डिलीवरी से भरोसा जीतें।',
        gu: 'ચોખ્ખી દુકાન, સાચું વજન, નિશ્ચિત ભાવ અને હોમ ડિલિવરીથી વિશ્વાસ જીતો.',
      },
    },
    {
      id: 'customer-dependency',
      label: { en: 'Customer / Single-Buyer Risk', hi: 'एक ही खरीदार पर निर्भरता', gu: 'એક જ ગ્રાહક પર નિર્ભરતા' },
      level: ['dairy', 'poultry', 'agriculture', 'food-processing', 'manufacturing'].includes(cat.slug) ? 'HIGH' : 'MEDIUM',
      explanation: singleBuyerWarning,
      mitigation: {
        en: 'Avoid putting more than 30% of sales into a single buyer or credit account.',
        hi: 'कुल बिक्री का 30% से ज्यादा एक ही ग्राहक या उधार पर निर्भर न रखें।',
        gu: 'કુલ વેચાણના 30% થી વધુ એક જ ખરીદનાર કે ઉધાર પર ન રાખો.',
      },
    },
    {
      id: 'price-fluctuations',
      label: { en: 'Price Fluctuations', hi: 'बाजार भाव में उतार-चढ़ाव', gu: 'બજાર ભાવમાં ફેરફાર' },
      level: ['agriculture', 'food-processing', 'dairy', 'poultry'].includes(cat.slug) ? 'MEDIUM' : 'LOW',
      explanation: {
        en: 'Wholesale rates move weekly; selling at old fixed rates can shrink profit.',
        hi: 'थोक दाम हर हफ्ते बदलते हैं; पुराने दाम पर बेचने से मुनाफा घट जाता है।',
        gu: 'જથ્થાબંધ ભાવ બદલાય છે; જૂના ભાવે વેચવાથી નફો ઘટી શકે.',
      },
      mitigation: {
        en: 'Review purchase cost & mandi prices every week and adjust packs accordingly.',
        hi: 'हर सप्ताह खरीद लागत और मंडी भाव देखकर दाम या पैक साइज़ अपडेट करें।',
        gu: 'દર અઠવાડિયે ખરીદ ખર્ચ અને મંડી ભાવ જોઈને ભાવ સુધારો.',
      },
    },
    {
      id: 'working-capital',
      label: { en: 'Working Capital Shortage', hi: 'कार्यशील पूंजी की कमी', gu: 'કાર્યશીલ મૂડીની અછત' },
      level: budgetTier === 'MICRO' ? 'HIGH' : 'MEDIUM',
      explanation: {
        en: 'First 2–3 months of sales can be slow while rent, electricity & loan obligations begin.',
        hi: 'शुरुआती 2–3 महीने बिक्री धीमी रह सकती है जबकि खर्च लगातार चलते रहते हैं।',
        gu: 'શરૂઆતના 2–3 મહિના વેચાણ ધીમું હોઈ શકે પરંતુ ખર્ચ ચાલુ રહે છે.',
      },
      mitigation: {
        en: 'Keep at least 2 months of fixed expenses aside as cash buffer before launch.',
        hi: 'शुरुआत से पहले कम से कम 2 माह के खर्च जितनी नकद राशि अलग सुरक्षित रखें।',
        gu: 'શરૂઆત પહેલા ઓછામાં ઓછા 2 મહિનાના ખર્ચ જેટલી રોકડ અલગ રાખો.',
      },
    },
    {
      id: 'operational-risk',
      label: { en: 'Operational & Compliance Risk', hi: 'संचालन व नियम जोखिम', gu: 'સંચાલન અને નિયમ જોખમ' },
      level: ['food-processing', 'dairy', 'poultry', 'agriculture'].includes(cat.slug) ? 'MEDIUM' : 'LOW',
      explanation: {
        en: 'Hygiene, expiry tracking, simple bookkeeping and local licences (Udyam/FSSAI) protect the business.',
        hi: 'साफ-सफाई, एक्सपायरी जाँच, सरल हिसाब और जरूरी पंजीकरण (उद्यम/FSSAI) से नुकसान बचता है।',
        gu: 'સ્વચ્છતા, એક્સપાયરી તપાસ, હિસાબ અને જરૂરી રજિસ્ટ્રેશન (ઉદ્યમ/FSSAI) જરૂરી છે.',
      },
      mitigation: {
        en: 'Use digital UPI payments, register free on Udyam portal & check FSSAI if selling food.',
        hi: 'UPI से भुगतान लें, मुफ्त उद्यम रजिस्ट्रेशन करें और खाने-पीने के काम में FSSAI जाँचें।',
        gu: 'UPI સ્વીકારો, ઉદ્યમ રજિસ્ટ્રેશન કરો અને ખાદ્ય વ્યવસાય માટે FSSAI તપાસો.',
      },
    },
  ];

  const payload = {
    locationName: input.locationName || district,
    coordinates: { lat, lng, isApproximate: input.latitude == null || resolved.isApproximate },
    state,
    district,
    radiusKm,
    areaSqKm,
    budgetTier,
    projectCostUsed: projectCost,
    businessCategory: { slug: cat.slug, name: cat.name },
    demographics: {
      level: demo.level,
      referenceLabel: demo.label,
      densityPerSqKm: demo.densityPerSqKm,
      ruralSharePct: demo.ruralSharePct,
      purchasingPowerTier: demo.purchasingPowerTier,
      pricingMultiplier: demo.pricingMultiplier,
      estimatedTotalPopulationInRadius: estTotalPopulation,
      estimatedHouseholdsInRadius: estHouseholds,
      competitorDensityPer10k: competitorsPer10k,
      competitorDensityLevel: densityLevel,
      formulaNote: `Area (${areaSqKm} sq km) × ${demo.densityPerSqKm}/sq km × 0.72 rural habitable adjustment ≈ ${estTotalPopulation.toLocaleString('en-IN')} residents (~${estHouseholds.toLocaleString('en-IN')} households).`,
      sourceLabel: demo.sourceLabel,
      sourceDate: demo.sourceDate,
    },
    customerBaseStatus: {
      verifiedPopulationAvailable: false,
      note: {
        hi: `Census 2011 (${demo.level === 'DISTRICT' ? 'जिला' : 'राज्य'} औसत: ${demo.densityPerSqKm}/वर्ग किमी) से ${radiusKm} किमी दायरे में लगभग ${estHouseholds.toLocaleString('en-IN')} परिवारों का ऐतिहासिक अनुमान है। सटीक संख्या ग्राम पंचायत से जांचकर नीचे सुधार सकते हैं।`,
        gu: `Census 2011 (${demo.level === 'DISTRICT' ? 'જિલ્લા' : 'રાજ્ય'} સરેરાશ: ${demo.densityPerSqKm}/ચો.કિમી) મુજબ ${radiusKm} કિમીમાં અંદાજે ${estHouseholds.toLocaleString('en-IN')} પરિવારો. ચોક્કસ સંખ્યા ગ્રામ પંચાયત પાસેથી ચકાસો.`,
        en: `Based on Census 2011 ${demo.level.toLowerCase()} baseline (${demo.densityPerSqKm}/sq km), estimated ~${estHouseholds.toLocaleString('en-IN')} households in ${radiusKm} km. Not live village census — confirm via Gram Panchayat or override manually.`,
      },
      sourceType: 'OFFICIAL_PUBLIC_DATASET' as DataSourceType,
      sourceDate: demo.sourceDate,
    },
    nearbySettlementsGuide: {
      hi: `${radiusKm} किमी सीधी-रेखा दायरे (~${areaSqKm} वर्ग किमी) के आसपास के गाँवों, बस स्टैंड, स्कूल व साप्ताहिक हाट को देखें।`,
      gu: `${radiusKm} કિમી વિસ્તાર (~${areaSqKm} ચો.કિમી) ના ગામો, બસ સ્ટેન્ડ અને હાટ બજારને તપાસો.`,
      en: `Review villages, bus stands, schools, and weekly haats within the ${radiusKm} km straight-line circle (~${areaSqKm} sq km).`,
    },
    distributionChannels: [
      { hi: 'सीधी दुकान बिक्री', gu: 'સીધું દુકાન વેચાણ', en: 'Direct walk-in counter sales' },
      { hi: 'WhatsApp / फोन ऑर्डर और लोकल डिलीवरी', gu: 'WhatsApp / ફોન ઓર્ડર અને ડિલિવરી', en: 'WhatsApp / phone orders & local delivery' },
      { hi: 'साप्ताहिक हाट और पास के गाँव के रिटेलर', gu: 'અઠવાડિક હાટ અને નજીકના રિટેલરો', en: 'Weekly haat markets & neighboring village shops' },
    ],
    competitorsData: osmResult,
    underservedOpportunities: [
      densityLevel === 'LOW'
        ? {
            hi: `कम दर्ज प्रतिस्पर्धा (${competitorsPer10k}/10,000 लोग): पहले 5–7 गाँवों में प्रत्यक्ष जाँच कर नियमित सप्लाई का मौका देखें।`,
            gu: `ઓછી નોંધાયેલી હરીફાઈ (${competitorsPer10k}/10,000 લોકો): નજીકના ગામોમાં સીધી તપાસ કરો.`,
            en: `Low mapped competitor density (${competitorsPer10k} per 10k residents) — investigate if local demand is underserved.`,
          }
        : {
            hi: 'स्वच्छ पैकिंग, निश्चित दाम और डिजिटल (UPI) भुगतान सुविधा से अलग पहचान बनाएं।',
            gu: 'સ્વચ્છ પેકિંગ, નિશ્ચિત ભાવ અને UPI ચુકવણીથી અલગ ઓળખ બનાવો.',
            en: 'Differentiate via clean packaging, fixed pricing & UPI payments (opportunity to investigate).',
          },
      {
        hi: 'नियमित खुलने का समय और घर/खेत तक छोटी डिलीवरी (जाँचने योग्य अवसर)',
        gu: 'નિયમિત સમય અને ઘર સુધી ડિલિવરી (તપાસવા જેવી તક)',
        en: 'Reliable hours & local doorstep delivery (opportunity to investigate)',
      },
      {
        hi: 'पास के छोटे गाँव की दुकानों को छोटा थोक बैच सप्लाई (जाँचने योग्य अवसर)',
        gu: 'નજીકના નાના ગામોની દુકાનોને નાના બેચમાં સપ્લાય (તપાસવા જેવી તક)',
        en: 'Small-batch wholesale supply to nearby hamlet shops (opportunity to investigate)',
      },
    ],
    swot: {
      strengths: [
        cat.sampleBusinesses[0].advantages[0],
        {
          hi: `${budgetTier} स्तर (${formatINR(projectCost)}): ग्रामीण किराया कम और स्थानीय जान-पहचान से भरोसा।`,
          gu: `${budgetTier} સ્તર (${formatINR(projectCost)}): ઓછું ભાડું અને સ્થાનિક ઓળખાણથી વિશ્વાસ.`,
          en: `${budgetTier} budget (${formatINR(projectCost)}): Lower rural overhead and direct community trust.`,
        },
      ],
      weaknesses: [cat.sampleBusinesses[0].risks[0], budgetSwotWeakness],
      opportunities: [
        budgetSwotOpportunity,
        { hi: 'UPI व WhatsApp से बार-बार आने वाले नियमित ग्राहक', gu: 'UPI અને WhatsApp થી નિયમિત ગ્રાહકો', en: 'Repeat customers via UPI & WhatsApp ordering' },
      ],
      threats: [
        singleBuyerWarning,
        { hi: 'मौसम, बिजली, उधार और सप्लाई चेन में बाधा', gu: 'મોસમ, વીજળી, ઉધારી અને સપ્લાયમાં વિલંબ', en: 'Seasonal demand swings, power outages, credit lock-in & supply delays' },
      ],
    },
    detailedSwot,
    threatAssessment,
    competitorBreakdown: {
      verifiedByUser: manualCount,
      mappedUnverifiedOsm: osmCount,
      estimatedAdditionalNote: {
        en: 'OpenStreetMap never lists every rural shop. Always confirm unmapped village shops physically.',
        hi: 'OpenStreetMap में गाँव की हर दुकान दर्ज नहीं होती। आसपास की अन-मैप दुकानों की प्रत्यक्ष गिनती करें।',
        gu: 'OpenStreetMap માં ગામની દરેક દુકાન નથી હોતી. સ્થાનિક તપાસ અવશ્ય કરો.',
      },
      lastCheckedAt,
    },
    lastCheckedAt,
    singleBuyerDependencyRisk: singleBuyerWarning,
    seasonalAndSupplyRisks: {
      riskLevel: cat.seasonalityRisk,
      hi:
        cat.seasonalityRisk === 'HIGH'
          ? 'यह व्यवसाय मौसम और फसल चक्र से काफ़ी प्रभावित होता है। 2–3 माह का खर्च अलग रखें।'
          : cat.seasonalityRisk === 'MEDIUM'
          ? 'त्योहार, शादी और स्कूल सत्र में मांग बढ़ती है। स्टॉक पहले से तैयार रखें।'
          : 'आवश्यक सेवा होने से साल भर लगभग स्थिर मांग रहती है, फिर भी बारिश में सप्लाई पर ध्यान दें।',
      gu:
        cat.seasonalityRisk === 'HIGH'
          ? 'આ વ્યવસાય મોસમ અને પાક ચક્રથી વધુ પ્રભાવિત થાય છે. 2–3 મહિનાનો ખર્ચ અલગ રાખો.'
          : cat.seasonalityRisk === 'MEDIUM'
          ? 'તહેવાર અને લગ્ન સીઝનમાં માંગ વધે છે. સ્ટોક અગાઉથી તૈયાર રાખો.'
          : 'રોજિંદી જરૂરિયાત હોવાથી આખું વર્ષ લગભગ સ્થાયી માંગ રહે છે.',
      en:
        cat.seasonalityRisk === 'HIGH'
          ? 'Strongly affected by monsoon and harvest cycles. Keep 2–3 months of expense buffer.'
          : cat.seasonalityRisk === 'MEDIUM'
          ? 'Demand peaks around festivals, weddings and school sessions. Plan stock ahead.'
          : 'Essential demand stays relatively steady year-round; plan logistics during monsoon.',
    },
    pricingBenchmark: {
      indicativeSellingPrice: optimalSellingPrice,
      economyPrice,
      valueAddPrice,
      indicativeUnitCost: adjustedUnitCost,
      indicativeGrossMarginPct: adjustedMarginPct,
      purchasingPowerTier: demo.purchasingPowerTier,
      pricingMultiplier: demo.pricingMultiplier,
      estimatedMonthlyLocalMarketValue: estMonthlyMarketValue,
      note: {
        hi: `क्षेत्रीय क्रय शक्ति (${demo.purchasingPowerTier}, गुणक ${demo.pricingMultiplier}×) के आधार पर अनुमानित दाम। शुरुआत से पहले 3 स्थानीय दुकानों/मंडी से दाम मिलाएं।`,
        gu: `પ્રાદેશિક ખરીદ શક્તિ (${demo.purchasingPowerTier}, ${demo.pricingMultiplier}×) મુજબ અંદાજિત ભાવ. શરૂ કરતાં પહેલાં 3 સ્થાનિક દુકાનોના ભાવ ચકાસો.`,
        en: `Adjusted for ${state} regional purchasing power tier (${demo.purchasingPowerTier}, ${demo.pricingMultiplier}× baseline). Validate against 3 local shops or mandi rates.`,
      },
      sourceType: 'AI_OR_MODEL_ESTIMATE' as DataSourceType,
      sourceDate: DATA_REFERENCE_DATE,
    },
    scaGuidance,
    customerSegmentation,
    opportunityAnalysis,
    top3Opportunities,
    sourceAttribution: [
      {
        label: 'Map, Relevant Competitors & Settlements',
        sourceType: osmResult.status === 'LIVE_OSM_DATA' ? 'VERIFIED_BUSINESS_DIRECTORY' : 'USER_PROVIDED',
        detail: osmResult.status === 'LIVE_OSM_DATA' ? 'OpenStreetMap / Overpass API (straight-line Haversine distance)' : 'Live directory unreachable; no fabricated data shown',
        confidence: osmResult.status === 'LIVE_OSM_DATA' ? 'PARTIAL (some rural shops are unmapped)' : 'UNAVAILABLE (add manually)',
        date: osmResult.sourceDate,
      },
      {
        label: 'Demographics & Purchasing Power',
        sourceType: 'OFFICIAL_PUBLIC_DATASET',
        detail: demo.sourceLabel,
        confidence: demo.level === 'DISTRICT' ? 'HISTORICAL DISTRICT BASELINE (2011)' : 'STATE AVERAGE BASELINE',
        date: demo.sourceDate,
      },
      {
        label: 'SWOT, Pricing & Market Value',
        sourceType: 'AI_OR_MODEL_ESTIMATE',
        detail: `Budget-tailored (${budgetTier}) rural MSME model — validate with physical survey`,
        confidence: 'ESTIMATE (indicative baseline only)',
        date: DATA_REFERENCE_DATE,
      },
    ],
    fromCache: false,
  };

  if (marketCache.size > 120) {
    const firstKey = marketCache.keys().next().value;
    if (firstKey) marketCache.delete(firstKey);
  }
  marketCache.set(cacheKey, { data: payload, expiresAt: Date.now() + MARKET_CACHE_TTL_MS });
  return payload;
}
