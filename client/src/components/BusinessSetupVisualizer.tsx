import React, { useEffect, useMemo, useState } from 'react';
import { Box, CheckCircle2, RotateCw, Layers, ShieldCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, lt } from '../i18n/translations';
import { EquipmentSelectionItem } from '../types';

export type VisualizerScene =
  | 'grocery'
  | 'dairy'
  | 'tailoring'
  | 'agriculture'
  | 'food-processing'
  | 'mobile-repair'
  | 'manufacturing'
  | 'services'
  | 'poultry'
  | 'retail'
  | 'transport-delivery'
  | 'other-rural';

interface SceneObject extends EquipmentSelectionItem {
  // Position on isometric floor grid (percentages inside SVG/3D stage)
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  color: string;
  topColor: string;
  sideColor: string;
  emoji: string;
}

const SCENE_LABELS: Record<VisualizerScene, { en: string; hi: string; gu: string }> = {
  grocery: { en: 'Grocery Shop', hi: 'किराना दुकान', gu: 'કરિયાણા દુકાન' },
  dairy: { en: 'Village Dairy', hi: 'डेयरी यूनिट', gu: 'ડેરી યુનિટ' },
  tailoring: { en: 'Tailoring / Textiles', hi: 'सिलाई व वस्त्र', gu: 'સિલાઈ અને વસ્ત્રો' },
  agriculture: { en: 'Agri Input & Services', hi: 'कृषि सेवा केंद्र', gu: 'કૃષિ સેવા કેન્દ્ર' },
  'food-processing': { en: 'Food & Flour Mill', hi: 'खाद्य व आटा चक्की', gu: 'ખાદ્ય અને ઘંટી' },
  'mobile-repair': { en: 'Mobile Repair Shop', hi: 'मोबाइल रिपेयर', gu: 'મોબાઇલ રિપેર' },
  manufacturing: { en: 'Small Manufacturing', hi: 'लघु निर्माण इकाई', gu: 'લઘુ ઉત્પાદન એકમ' },
  services: { en: 'Local / Digital Services', hi: 'स्थानीय व डिजिटल सेवा', gu: 'સ્થાનિક / ડિજિટલ સેવા' },
  poultry: { en: 'Poultry & Egg Unit', hi: 'पोल्ट्री व अंडा इकाई', gu: 'પોલ્ટ્રી અને ઈંડા એકમ' },
  retail: { en: 'Retail & Household', hi: 'रिटेल व घरेलू सामान', gu: 'રિટેલ અને ઘરવખરી' },
  'transport-delivery': { en: 'Transport & Delivery', hi: 'परिवहन व डिलीवरी', gu: 'પરિવહન અને ડિલિવરી' },
  'other-rural': { en: 'Other Rural Trade', hi: 'अन्य ग्रामीण व्यवसाय', gu: 'અન્ય ગ્રામીણ વ્યવસાય' },
};

const ALL_SCENES: VisualizerScene[] = [
  'grocery',
  'dairy',
  'tailoring',
  'agriculture',
  'food-processing',
  'mobile-repair',
  'manufacturing',
  'services',
  'poultry',
  'retail',
  'transport-delivery',
  'other-rural',
];

function resolveScene(raw?: string): VisualizerScene {
  if (raw && (ALL_SCENES as string[]).includes(raw)) return raw as VisualizerScene;
  return 'grocery';
}

const SCENE_ITEMS: Record<VisualizerScene, SceneObject[]> = {
  grocery: [
    {
      id: 'shelves',
      name: { en: 'Display Shelves & Racks', hi: 'सामान रखने के रैक', gu: 'સામાન મૂકવાના રેક' },
      purpose: {
        en: 'Keep grains, oil, soaps & packets clean, visible and easy for customers to choose.',
        hi: 'राशन, तेल, साबुन और पैकेट साफ व व्यवस्थित दिखाने के लिए।',
        gu: 'અનાજ, તેલ, સાબુ અને પેકેટ ચોખ્ખા અને વ્યવસ્થિત ગોઠવવા.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 12,
      y: 12,
      w: 38,
      h: 16,
      depth: 22,
      color: '#1E8556',
      topColor: '#34A873',
      sideColor: '#125336',
      emoji: '🗄️',
    },
    {
      id: 'fridge',
      name: { en: 'Beverage & Dairy Fridge', hi: 'फ्रिज / कूलर', gu: 'ફ્રીજ / કૂલર' },
      purpose: {
        en: 'Store cold drinks, milk, curd & butter safely in summer for higher margin.',
        hi: 'गर्मियों में दूध, दही व कोल्ड ड्रिंक रखकर अतिरिक्त मुनाफा कमाने हेतु।',
        gu: 'ઉનાળામાં દૂધ, દહીં અને ઠંડા પીણા રાખી વધુ નફો મેળવવા.',
      },
      cost: 22000,
      essential: false,
      selected: true,
      x: 60,
      y: 12,
      w: 22,
      h: 18,
      depth: 28,
      color: '#0284C7',
      topColor: '#38BDF8',
      sideColor: '#0369A1',
      emoji: '❄️',
    },
    {
      id: 'counter',
      name: { en: 'Billing Counter & UPI Stand', hi: 'बिलिंग काउंटर व UPI स्टैंड', gu: 'બિલિંગ કાઉન્ટર અને UPI સ્ટેન્ડ' },
      purpose: {
        en: 'Front table for serving customers, cash drawer, notebook & digital QR payments.',
        hi: 'ग्राहकों की सेवा, नकद गल्ला, हिसाब कॉपी और QR भुगतान के लिए।',
        gu: 'ગ્રાહકોને સામાન આપવા, રોકડ અને QR ચુકવણી માટે.',
      },
      cost: 10000,
      essential: true,
      selected: true,
      x: 24,
      y: 54,
      w: 44,
      h: 16,
      depth: 16,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🧾',
    },
    {
      id: 'scale',
      name: { en: 'Electronic Weighing Scale', hi: 'डिजिटल तौल कांटा', gu: 'ડિજિટલ વજન કાંટો' },
      purpose: {
        en: 'Accurate transparent weight builds instant village customer trust.',
        hi: 'सही और पारदर्शी तौल से ग्राहकों का भरोसा बढ़ता है।',
        gu: 'સાચા વજનથી ગામના ગ્રાહકોનો વિશ્વાસ વધે છે.',
      },
      cost: 3500,
      essential: true,
      selected: true,
      x: 38,
      y: 44,
      w: 16,
      h: 10,
      depth: 9,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '⚖️',
    },
    {
      id: 'storage',
      name: { en: 'Grain Bins & Dry Storage', hi: 'अनाज ड्रम व गोदाम स्टोरेज', gu: 'અનાજ ડ્રમ અને સ્ટોરેજ' },
      purpose: {
        en: 'Protect wheat, rice, pulses & sugar bags from moisture and pests.',
        hi: 'गेहूँ, चावल, दाल और चीनी को नमी व चूहों से बचाने के लिए।',
        gu: 'ઘઉં, ચોખા, દાળ અને ખાંડને ભેજથી બચાવવા.',
      },
      cost: 8000,
      essential: true,
      selected: true,
      x: 8,
      y: 48,
      w: 14,
      h: 22,
      depth: 15,
      color: '#92400E',
      topColor: '#D97706',
      sideColor: '#78350F',
      emoji: '🛢️',
    },
    {
      id: 'inventory',
      name: { en: 'Initial Opening Stock', hi: 'शुरुआती राशन स्टॉक', gu: 'શરૂઆતી માલનો સ્ટોક' },
      purpose: {
        en: 'Fast-moving daily essentials (oil, atta, tea, soap, pulses, spices) for first 30 days.',
        hi: 'पहले महीने की तेज़ी से बिकने वाली ज़रूरी वस्तुएं (तेल, आटा, चाय, साबुन)।',
        gu: 'પહેલા મહિનાનો ઝડપથી વેચાતો જરૂરી માલ (તેલ, લોટ, ચા, સાબુ).',
      },
      cost: 45000,
      essential: true,
      selected: true,
      x: 68,
      y: 46,
      w: 22,
      h: 24,
      depth: 14,
      color: '#176B45',
      topColor: '#FDE8C8',
      sideColor: '#0F4D31',
      emoji: '📦',
    },
  ],
  dairy: [
    {
      id: 'chiller',
      name: { en: 'Bulk Milk Chiller / Fridge', hi: 'दूध चिलर / फ्रिज', gu: 'દૂધ ચિલર / ફ્રીજ' },
      purpose: {
        en: 'Keeps morning & evening milk fresh at 4°C to prevent spoilage losses.',
        hi: 'सुबह-शाम के दूध को 4°C पर ताज़ा रखकर खराब होने से बचाता है।',
        gu: 'સવાર-સાંજનું દૂધ 4°C પર તાજું રાખી બગાડ અટકાવે છે.',
      },
      cost: 42000,
      essential: true,
      selected: true,
      x: 14,
      y: 12,
      w: 32,
      h: 22,
      depth: 26,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '🧊',
    },
    {
      id: 'cans',
      name: { en: 'Stainless Steel Milk Cans (4×)', hi: 'स्टील दूध केन (4 नग)', gu: 'સ્ટીલ દૂધ કેન (4 નંગ)' },
      purpose: {
        en: 'Food-grade hygiene collection & transport cans (40L each).',
        hi: 'दूध एकत्र करने और डिलीवरी हेतु सुरक्षित स्टील केन।',
        gu: 'દૂધ ભરવા અને ડિલિવરી માટે સ્ટીલના સ્વચ્છ કેન.',
      },
      cost: 12000,
      essential: true,
      selected: true,
      x: 58,
      y: 16,
      w: 26,
      h: 20,
      depth: 18,
      color: '#64748B',
      topColor: '#CBD5E1',
      sideColor: '#334155',
      emoji: '🥛',
    },
    {
      id: 'fat-tester',
      name: { en: 'Digital Fat Tester & Scale', hi: 'फैट टेस्टर व वजन कांटा', gu: 'ફેટ ટેસ્ટર અને વજન કાંટો' },
      purpose: {
        en: 'Measures exact milk fat & SNF for fair farmer payout & buyer trust.',
        hi: 'दूध की फैट व गुणवत्ता जाँचकर उचित भाव तय करने के लिए।',
        gu: 'દૂધની ફેટ અને ગુણવત્તા માપી સાચો ભાવ નક્કી કરવા.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 24,
      y: 52,
      w: 36,
      h: 16,
      depth: 14,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🧪',
    },
    {
      id: 'inverter',
      name: { en: 'Power Inverter Backup', hi: 'बिजली इनवर्टर बैकअप', gu: 'વીજળી ઇન્વર્ટર બેકઅપ' },
      purpose: {
        en: 'Protects chilled milk & testing equipment during village power cuts.',
        hi: 'बिजली कटने के दौरान कूलिंग और टेस्टर चालू रखने हेतु।',
        gu: 'વીજળી કાપ દરમિયાન કૂલિંગ અને ટેસ્ટર ચાલુ રાખવા.',
      },
      cost: 16000,
      essential: false,
      selected: true,
      x: 68,
      y: 50,
      w: 20,
      h: 18,
      depth: 20,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🔋',
    },
    {
      id: 'initial-dairy',
      name: { en: 'Packaging & Opening Stock', hi: 'पैकिंग सामग्री व शुरुआती स्टॉक', gu: 'પેકિંગ અને શરૂઆતી સ્ટોક' },
      purpose: {
        en: 'Hygienic bottles/pouches, curd cups & first-week procurement float.',
        hi: 'दूध पाउच, दही कप और पहले सप्ताह की खरीद राशि।',
        gu: 'દૂધ પાઉચ, દહીં કપ અને પહેલા અઠવાડિયાની ખરીદી.',
      },
      cost: 20000,
      essential: true,
      selected: true,
      x: 6,
      y: 46,
      w: 16,
      h: 22,
      depth: 12,
      color: '#0F4D31',
      topColor: '#E5F2E9',
      sideColor: '#0A3320',
      emoji: '📦',
    },
  ],
  tailoring: [
    {
      id: 'sewing-machines',
      name: { en: 'Sewing Machines (2×)', hi: 'सिलाई मशीन (2 नग)', gu: 'સિલાઈ મશીન (2 નંગ)' },
      purpose: {
        en: 'One straight-stitch and one interlock/motorised unit for faster orders.',
        hi: 'तेज़ और साफ सिलाई के लिए 2 मशीनें (एक मोटर वाली या इंटरलॉक)।',
        gu: 'ઝડપી અને સ્વચ્છ સિલાઈ માટે 2 મશીન.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 12,
      y: 16,
      w: 34,
      h: 20,
      depth: 18,
      color: '#1E8556',
      topColor: '#34A873',
      sideColor: '#125336',
      emoji: '🧵',
    },
    {
      id: 'cutting-table',
      name: { en: 'Fabric Cutting Table', hi: 'कपड़ा कटिंग टेबल', gu: 'કપડાં કટિંગ ટેબલ' },
      purpose: {
        en: 'Flat sturdy surface for accurate chalk marking and clean cloth cutting.',
        hi: 'सही नाप और साफ कटिंग के लिए समतल मजबूत टेबल।',
        gu: 'સાચા માપ અને સ્વચ્છ કટિંગ માટે મજબૂત ટેબલ.',
      },
      cost: 6000,
      essential: true,
      selected: true,
      x: 52,
      y: 18,
      w: 34,
      h: 22,
      depth: 14,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '✂️',
    },
    {
      id: 'iron-board',
      name: { en: 'Steam Iron & Pressing Board', hi: 'स्टीम प्रेस व बोर्ड', gu: 'સ્ટીમ ઇસ્ત્રી અને બોર્ડ' },
      purpose: {
        en: 'Crisp final finishing increases repeat tailoring & boutique pricing.',
        hi: 'बढ़िया प्रेस व फिनिशिंग से ग्राहकों का भरोसा और रेट बढ़ता है।',
        gu: 'સારી ફિનિશિંગથી ગ્રાહકોનો વિશ્વાસ અને ભાવ વધે છે.',
      },
      cost: 3500,
      essential: true,
      selected: true,
      x: 16,
      y: 52,
      w: 24,
      h: 18,
      depth: 12,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '🧺',
    },
    {
      id: 'fabric-rack',
      name: { en: 'Thread, Lining & Fabric Rack', hi: 'धागा, अस्तर व कपड़ा स्टॉक', gu: 'દોરા, અસ્તર અને કાપડ સ્ટોક' },
      purpose: {
        en: 'Fast-moving threads, zippers, buttons, lace & basic uniform cloth.',
        hi: 'धागे, बटन, ज़िप, अस्तर और यूनिफॉर्म कपड़े का शुरुआती स्टॉक।',
        gu: 'દોરા, બટન, ઝિપ, અસ્તર અને યુનિફોર્મ કાપડનો સ્ટોક.',
      },
      cost: 8000,
      essential: true,
      selected: true,
      x: 52,
      y: 52,
      w: 30,
      h: 20,
      depth: 16,
      color: '#7C3AED',
      topColor: '#C4B5FD',
      sideColor: '#5B21B6',
      emoji: '🧶',
    },
  ],
  agriculture: [
    {
      id: 'storage-racks',
      name: { en: 'Dry Seed & Input Storage', hi: 'बीज व खाद सुरक्षित गोदाम', gu: 'બિયારણ અને ખાતર સ્ટોરેજ' },
      purpose: {
        en: 'Raised pallets keep seed bags & bio-inputs safe from damp floors.',
        hi: 'बीज व खाद की बोरियों को नमी से बचाने के लिए ऊँचे पैलेट व रैक।',
        gu: 'બિયારણ અને ખાતરની થેલીઓને ભેજથી બચાવવા રેક.',
      },
      cost: 16000,
      essential: true,
      selected: true,
      x: 10,
      y: 12,
      w: 38,
      h: 22,
      depth: 18,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🌱',
    },
    {
      id: 'sprayers',
      name: { en: 'Battery Sprayers & Tools (3×)', hi: 'स्प्रेयर पंप व कृषि उपकरण', gu: 'સ્પ્રેયર પંપ અને સાધનો' },
      purpose: {
        en: 'Rental sprayers & hand tools generate steady income across Kharif & Rabi.',
        hi: 'किसानों को किराए पर देकर खरीफ व रबी सीज़न में अतिरिक्त कमाई।',
        gu: 'ખેડૂતોને ભાડે આપી બંને મોસમમાં વધારાની આવક.',
      },
      cost: 14000,
      essential: false,
      selected: true,
      x: 58,
      y: 14,
      w: 28,
      h: 20,
      depth: 20,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '💦',
    },
    {
      id: 'agri-scale',
      name: { en: 'Platform Weighing Scale', hi: 'बड़ा तौल कांटा', gu: 'મોટો વજન કાંટો' },
      purpose: {
        en: 'Weigh heavy seed, fertilizer & produce bags accurately (up to 100 kg).',
        hi: 'बीज, खाद व उपज की भारी बोरियों की सही तौल (100 किलो तक)।',
        gu: 'બિયારણ અને ખાતરની ભારે થેલીઓના સાચા વજન માટે.',
      },
      cost: 6500,
      essential: true,
      selected: true,
      x: 16,
      y: 50,
      w: 22,
      h: 18,
      depth: 10,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '⚖️',
    },
    {
      id: 'agri-stock',
      name: { en: 'Opening Seeds & Bio-Inputs', hi: 'शुरुआती बीज व जैविक खाद स्टॉक', gu: 'શરૂઆતી બિયારણ અને ખાતર સ્ટોક' },
      purpose: {
        en: 'Local crop seeds, micronutrients & approved bio-fertilizers for first cycle.',
        hi: 'स्थानीय फसलों के प्रमाणित बीज और जैविक खाद का शुरुआती स्टॉक।',
        gu: 'સ્થાનિક પાકના પ્રમાણિત બિયારણ અને ખાતરનો સ્ટોક.',
      },
      cost: 28000,
      essential: true,
      selected: true,
      x: 48,
      y: 48,
      w: 38,
      h: 24,
      depth: 16,
      color: '#D9821E',
      topColor: '#FDE8C8',
      sideColor: '#9E5C10',
      emoji: '🌾',
    },
  ],
  'food-processing': [
    {
      id: 'pulverizer',
      name: { en: 'Flour Mill / Spice Pulverizer', hi: 'आटा चक्की / मसाला मशीन', gu: 'ઘંટી / મસાલા મશીન' },
      purpose: {
        en: 'Core machine for fresh wheat/millet flour or clean ground spices.',
        hi: 'ताज़ा आटा व साफ़ पिसे मसालों के उत्पादन की मुख्य मशीन।',
        gu: 'તાજો લોટ અને ચોખ્ખા મસાલા દળવા માટેનું મુખ્ય મશીન.',
      },
      cost: 55000,
      essential: true,
      selected: true,
      x: 12,
      y: 12,
      w: 36,
      h: 26,
      depth: 26,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '⚙️',
    },
    {
      id: 'sealer',
      name: { en: 'Pouch Sealing & Packing Table', hi: 'पैकिंग व सीलिंग मशीन', gu: 'પેકિંગ અને સીલિંગ મશીન' },
      purpose: {
        en: 'Hygienic sealed pouches extend shelf life and allow retail-shop supply.',
        hi: 'साफ-सुथरे सीलबंद पैक से शेल्फ लाइफ व दुकानों में बिक्री बढ़ती है।',
        gu: 'સીલબંધ પેકેટથી ટકાઉપણું અને દુકાનોમાં વેચાણ વધે છે.',
      },
      cost: 15000,
      essential: true,
      selected: true,
      x: 56,
      y: 16,
      w: 30,
      h: 20,
      depth: 14,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '📦',
    },
    {
      id: 'food-scale',
      name: { en: 'Digital Scale & Steel Bins', hi: 'डिजिटल कांटा व स्टील ड्रम', gu: 'ડિજિટલ કાંટો અને સ્ટીલ ડ્રમ' },
      purpose: {
        en: 'Food-grade drums prevent moisture & give exact packet weights.',
        hi: 'अनाज को नमी से बचाने व सटीक तौल में पैक करने हेतु।',
        gu: 'અનાજને ભેજથી બચાવવા અને સાચા વજનમાં પેક કરવા.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 14,
      y: 50,
      w: 28,
      h: 20,
      depth: 18,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '⚖️',
    },
    {
      id: 'raw-grain',
      name: { en: 'Raw Grain / Spice Stock & Pouches', hi: 'कच्चा अनाज व पैकिंग पाउच', gu: 'કાચો માલ અને પેકિંગ પાઉચ' },
      purpose: {
        en: 'Initial crop batch, printed pouches, FSSAI labelling & power wiring.',
        hi: 'शुरुआती कच्चा माल, पैकिंग पाउच, लेबल और बिजली फिटिंग।',
        gu: 'શરૂઆતી કાચો માલ, પાઉચ, લેબલ અને વીજળી ફિટિંગ.',
      },
      cost: 35000,
      essential: true,
      selected: true,
      x: 52,
      y: 48,
      w: 34,
      h: 24,
      depth: 14,
      color: '#176B45',
      topColor: '#E5F2E9',
      sideColor: '#0F4D31',
      emoji: '🌶️',
    },
  ],
  'mobile-repair': [
    {
      id: 'rework-station',
      name: { en: 'Soldering & Hot-Air Station', hi: 'सोल्डरिंग व हॉट-एयर मशीन', gu: 'સોલ્ડરિંગ અને હોટ-એર મશીન' },
      purpose: {
        en: 'Core bench equipment for charging ports, ICs, mics & screen fixes.',
        hi: 'चार्जिंग पोर्ट, स्क्रीन, माइक व IC सुधारने की मुख्य मशीन।',
        gu: 'ચાર્જિંગ પોર્ટ, સ્ક્રીન, માઈક અને IC રિપેર માટે.',
      },
      cost: 12000,
      essential: true,
      selected: true,
      x: 12,
      y: 16,
      w: 34,
      h: 22,
      depth: 18,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '🔧',
    },
    {
      id: 'toolkit-bench',
      name: { en: 'Repair Bench & Precision Toolkit', hi: 'रिपेयर टेबल व टूलकिट', gu: 'રિપેર ટેબલ અને ટૂલકિટ' },
      purpose: {
        en: 'Well-lit anti-static mat, screwdrivers, glue lamp & magnifying glass.',
        hi: 'अच्छी रोशनी, स्क्रूड्राइवर सेट, UV लाइट व मैग्नीफाइंग ग्लास।',
        gu: 'સારી લાઈટ, સ્ક્રુડ્રાઈવર સેટ અને જરૂરી ઓજારો.',
      },
      cost: 9000,
      essential: true,
      selected: true,
      x: 54,
      y: 16,
      w: 32,
      h: 20,
      depth: 14,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '🛠️',
    },
    {
      id: 'display-cabinet',
      name: { en: 'Glass Accessories Counter', hi: 'एक्सेसरीज़ डिस्प्ले काउंटर', gu: 'એસેસરીઝ ડિસ્પ્લે કાઉન્ટર' },
      purpose: {
        en: 'Displays fast-moving covers, tempered glass, chargers & cables.',
        hi: 'कवर, टेम्पर्ड ग्लास, चार्जर व केबल बिक्री से रोज़ाना नकद कमाई।',
        gu: 'કવર, ગ્લાસ, ચાર્જર અને કેબલના વેચાણથી રોજિંદી આવક.',
      },
      cost: 12000,
      essential: true,
      selected: true,
      x: 16,
      y: 50,
      w: 34,
      h: 22,
      depth: 16,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '📱',
    },
    {
      id: 'spares-stock',
      name: { en: 'Initial Spares & Accessories', hi: 'शुरुआती स्पेयर व एक्सेसरीज़', gu: 'શરૂઆતી સ્પેર અને એસેસરીઝ' },
      purpose: {
        en: 'Popular chargers, earphones, tempered glass & batteries (avoid slow models).',
        hi: 'ज़्यादा बिकने वाले चार्जर, ग्लास, बैटरी व केबल का स्टॉक।',
        gu: 'વધુ વેચાતા ચાર્જર, ગ્લાસ, બેટરી અને કેબલનો સ્ટોક.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 56,
      y: 48,
      w: 30,
      h: 22,
      depth: 12,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🔋',
    },
  ],
  manufacturing: [
    {
      id: 'main-machine',
      name: { en: 'Semi-Automatic Production Machine', hi: 'सेमी-ऑटोमेटिक उत्पादन मशीन', gu: 'સેમી-ઓટોમેટિક ઉત્પાદન મશીન' },
      purpose: {
        en: 'Core machine (e.g., paper plate, agarbatti, detergent or utility moulder).',
        hi: 'दोना-पत्तल, अगरबत्ती, डिटर्जेंट या छोटे उत्पाद की मुख्य मशीन।',
        gu: 'પેપર પ્લેટ, અગરબત્તી કે ડિટર્જન્ટનું મુખ્ય મશીન.',
      },
      cost: 80000,
      essential: true,
      selected: true,
      x: 12,
      y: 12,
      w: 40,
      h: 26,
      depth: 28,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '🏭',
    },
    {
      id: 'power-wiring',
      name: { en: 'Wiring, Stabilizer & Safety Gear', hi: 'बिजली फिटिंग व स्टेबलाइज़र', gu: 'વીજળી ફિટિંગ અને સ્ટેબિલાઇઝર' },
      purpose: {
        en: 'Protects machine motor from rural voltage spikes and ensures safety.',
        hi: 'वोल्टेज उतार-चढ़ाव से मोटर बचाने और सुरक्षित काम के लिए।',
        gu: 'વોલ્ટેજ વધઘટથી મોટર બચાવવા અને સલામતી માટે.',
      },
      cost: 18000,
      essential: true,
      selected: true,
      x: 60,
      y: 14,
      w: 26,
      h: 20,
      depth: 18,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '⚡',
    },
    {
      id: 'raw-material',
      name: { en: 'First Batch Raw Material', hi: 'पहले बैच का कच्चा माल', gu: 'પ્રથમ બેચનો કાચો માલ' },
      purpose: {
        en: 'Paper rolls, bamboo sticks, perfume/chemicals or moulding stock.',
        hi: 'शुरुआती उत्पादन हेतु आवश्यक कच्चा माल व पैकिंग सामग्री।',
        gu: 'શરૂઆતી ઉત્પાદન માટે કાચો માલ અને પેકિંગ.',
      },
      cost: 35000,
      essential: true,
      selected: true,
      x: 12,
      y: 50,
      w: 36,
      h: 22,
      depth: 16,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '📦',
    },
    {
      id: 'packing-area',
      name: { en: 'Weighing, Packing & Dispatch Racks', hi: 'तौल, पैकिंग व स्टॉक रैक', gu: 'વજન, પેકિંગ અને સ્ટોક રેક' },
      purpose: {
        en: 'Organized storage keeps finished bundles clean for wholesale buyers.',
        hi: 'तैयार माल को साफ-सुथरा रखकर थोक विक्रेताओं को देने हेतु।',
        gu: 'તૈયાર માલને ચોખ્ખો રાખી જથ્થાબંધ વેચાણ માટે.',
      },
      cost: 20000,
      essential: true,
      selected: true,
      x: 56,
      y: 48,
      w: 30,
      h: 24,
      depth: 16,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '🗄️',
    },
  ],
  services: [
    {
      id: 'computer-setup',
      name: { en: 'Laptop / Desktop Computer', hi: 'लैपटॉप / कंप्यूटर सेटअप', gu: 'લેપટોપ / કમ્પ્યુટર સેટઅપ' },
      purpose: {
        en: 'Required for CSC/online forms, certificates, ticketing & billing services.',
        hi: 'ऑनलाइन फॉर्म, प्रमाण-पत्र, टिकट और डिजिटल सेवाओं के लिए।',
        gu: 'ઓનલાઈન ફોર્મ, પ્રમાણપત્ર અને ડિજિટલ સેવાઓ માટે.',
      },
      cost: 28000,
      essential: true,
      selected: true,
      x: 14,
      y: 14,
      w: 32,
      h: 22,
      depth: 18,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '💻',
    },
    {
      id: 'printer-scanner',
      name: { en: 'All-in-One Printer & Scanner', hi: 'प्रिंटर, स्कैनर व ज़ेरॉक्स मशीन', gu: 'પ્રિન્ટર, સ્કેનર અને ઝેરોક્ષ' },
      purpose: {
        en: 'Low-cost ink-tank unit handles daily photocopying, scans & printouts.',
        hi: 'रोज़ाना फोटोकॉपी, स्कैनिंग और प्रिंट निकालने की मुख्य मशीन।',
        gu: 'રોજિંદી ઝેરોક્ષ, સ્કેન અને પ્રિન્ટ માટે.',
      },
      cost: 14000,
      essential: true,
      selected: true,
      x: 56,
      y: 16,
      w: 28,
      h: 20,
      depth: 18,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '🖨️',
    },
    {
      id: 'ups-internet',
      name: { en: 'Inverter/UPS & Wi-Fi Router', hi: 'इनवर्टर/UPS व इंटरनेट राउटर', gu: 'ઇન્વર્ટર/UPS અને ઇન્ટરનેટ' },
      purpose: {
        en: 'Prevents form loss during power cuts and keeps service dependable.',
        hi: 'बिजली जाने पर भी काम चालू रखने और भरोसेमंद सेवा हेतु।',
        gu: 'વીજળી કાપ દરમિયાન પણ કામ ચાલુ રાખવા.',
      },
      cost: 9000,
      essential: true,
      selected: true,
      x: 16,
      y: 50,
      w: 28,
      h: 20,
      depth: 14,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '📶',
    },
    {
      id: 'furniture-lam',
      name: { en: 'Desk, Chairs & Laminator', hi: 'टेबल-कुर्सी व लैमिनेटर', gu: 'ટેબલ-ખુરશી અને લેમિનેટર' },
      purpose: {
        en: 'Comfortable customer seating plus lamination for cards & documents.',
        hi: 'ग्राहकों के बैठने की जगह और कार्ड/कागज़ात लैमिनेशन हेतु।',
        gu: 'ગ્રાહક બેઠક અને દસ્તાવેજ લેમિનેશન માટે.',
      },
      cost: 7000,
      essential: false,
      selected: true,
      x: 54,
      y: 50,
      w: 30,
      h: 20,
      depth: 12,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🪑',
    },
  ],
  poultry: [
    {
      id: 'mesh-shed',
      name: { en: 'Ventilated Wire-Mesh Shed Fitout', hi: 'हवादार शेड व जाली व्यवस्था', gu: 'હવાદાર શેડ અને જાળી વ્યવસ્થા' },
      purpose: {
        en: 'Protects birds from predators, heat stress & monsoon moisture.',
        hi: 'पक्षियों को मौसम, गर्मी और जानवरों से सुरक्षित रखने हेतु।',
        gu: 'પક્ષીઓને ગરમી, વરસાદ અને પ્રાણીઓથી બચાવવા.',
      },
      cost: 35000,
      essential: true,
      selected: true,
      x: 10,
      y: 12,
      w: 44,
      h: 24,
      depth: 24,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🏠',
    },
    {
      id: 'feeders-drinkers',
      name: { en: 'Feeders & Water Drinkers Set', hi: 'दाना-पानी के बर्तन (सेट)', gu: 'દાણા-પાણીના વાસણોનો સેટ' },
      purpose: {
        en: 'Clean hanging trays cut feed wastage and keep flock healthy.',
        hi: 'साफ बर्तन से दाने की बर्बादी कम होती है और बीमारी घटती है।',
        gu: 'સ્વચ્છ વાસણોથી દાણાનો બગાડ અને રોગચાળો ઘટે છે.',
      },
      cost: 12000,
      essential: true,
      selected: true,
      x: 60,
      y: 14,
      w: 28,
      h: 20,
      depth: 16,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '💧',
    },
    {
      id: 'brooder-lights',
      name: { en: 'Brooding Heaters & Lighting', hi: 'ब्रूडर हीटर व लाइट व्यवस्था', gu: 'બ્રૂડર હીટર અને લાઈટ' },
      purpose: {
        en: 'Maintains safe warmth for chicks during their first 2–3 weeks.',
        hi: 'शुरुआती 2–3 हफ्ते चूज़ों को सही तापमान पर रखने हेतु।',
        gu: 'શરૂઆતના 2–3 અઠવાડિયા બચ્ચાને યોગ્ય ગરમી આપવા.',
      },
      cost: 8000,
      essential: true,
      selected: true,
      x: 14,
      y: 50,
      w: 28,
      h: 20,
      depth: 14,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '💡',
    },
    {
      id: 'chicks-feed',
      name: { en: 'First Batch Chicks, Feed & Vaccines', hi: 'पहले बैच के चूज़े, दाना व दवा', gu: 'પ્રથમ બેચના બચ્ચા, દાણા અને દવા' },
      purpose: {
        en: 'Starting batch, starter/finisher feed & preventive vaccination kit.',
        hi: 'शुरुआती बैच, दाना और बीमारी से बचाव की टीके/दवाइयाँ।',
        gu: 'શરૂઆતનો બેચ, દાણા અને રસીકરણ કિટ.',
      },
      cost: 30000,
      essential: true,
      selected: true,
      x: 50,
      y: 48,
      w: 36,
      h: 24,
      depth: 16,
      color: '#92400E',
      topColor: '#FDE8C8',
      sideColor: '#78350F',
      emoji: '🥚',
    },
  ],
  retail: [
    {
      id: 'display-racks',
      name: { en: 'Garment / Utensil Display Racks', hi: 'डिस्प्ले रैक व हैंगर', gu: 'ડિસ્પ્લે રેક અને હેંગર' },
      purpose: {
        en: 'Neat vertical display encourages browsing and keeps stock dust-free.',
        hi: 'सामान व्यवस्थित दिखाकर ग्राहक आकर्षण व बिक्री बढ़ाने हेतु।',
        gu: 'સામાન વ્યવસ્થિત ગોઠવી વેચાણ વધારવા.',
      },
      cost: 24000,
      essential: true,
      selected: true,
      x: 10,
      y: 12,
      w: 40,
      h: 20,
      depth: 22,
      color: '#7C3AED',
      topColor: '#C4B5FD',
      sideColor: '#5B21B6',
      emoji: '👗',
    },
    {
      id: 'retail-counter',
      name: { en: 'Billing Counter, Mirror & UPI', hi: 'काउंटर, शीशा व UPI स्टैंड', gu: 'કાઉન્ટર, અરીસો અને UPI' },
      purpose: {
        en: 'Clean checkout desk with LED light, billing book & digital payments.',
        hi: 'बिलिंग, पैकिंग और डिजिटल भुगतान की आसान व्यवस्था।',
        gu: 'બિલિંગ, પેકિંગ અને ડિજિટલ ચુકવણી માટે.',
      },
      cost: 16000,
      essential: true,
      selected: true,
      x: 56,
      y: 16,
      w: 30,
      h: 20,
      depth: 16,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🪞',
    },
    {
      id: 'signboard-lights',
      name: { en: 'Shop Signboard & LED Lighting', hi: 'दुकान बोर्ड व तेज LED लाइट', gu: 'દુકાન બોર્ડ અને LED લાઈટ' },
      purpose: {
        en: 'Good visibility from the main road draws footfall in evenings.',
        hi: 'मुख्य सड़क से साफ दिखने पर शाम की बिक्री बढ़ती है।',
        gu: 'મુખ્ય રસ્તા પરથી સારી ઓળખ માટે.',
      },
      cost: 12000,
      essential: false,
      selected: true,
      x: 14,
      y: 50,
      w: 28,
      h: 18,
      depth: 12,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '✨',
    },
    {
      id: 'retail-stock',
      name: { en: 'Opening Seasonal Merchandise', hi: 'शुरुआती सीज़नल स्टॉक', gu: 'શરૂઆતી સીઝનલ માલ' },
      purpose: {
        en: 'Curated fast-moving sizes, daily garments, footwear or steel utensils.',
        hi: 'तेज़ी से बिकने वाले कपड़े, बर्तन या घरेलू सामान का शुरुआती स्टॉक।',
        gu: 'ઝડપથી વેચાતા કપડાં, વાસણ કે ઘરવખરીનો સ્ટોક.',
      },
      cost: 70000,
      essential: true,
      selected: true,
      x: 48,
      y: 46,
      w: 38,
      h: 26,
      depth: 16,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🛍️',
    },
  ],
  'transport-delivery': [
    {
      id: 'cargo-vehicle',
      name: { en: 'E-Rickshaw Loader / Mini Cargo', hi: 'ई-रिक्शा लोडर / छोटा मालवाहक', gu: 'ઈ-રિક્ષા લોડર / નાનું ટેમ્પો' },
      purpose: {
        en: 'Core vehicle for mandi-to-shop haulage and village parcel drops.',
        hi: 'मंडी से दुकान और गाँव-गाँव माल पहुँचाने का मुख्य वाहन।',
        gu: 'મંડીથી દુકાન અને ગામડે માલ પહોંચાડવાનું મુખ્ય વાહન.',
      },
      cost: 95000,
      essential: true,
      selected: true,
      x: 14,
      y: 14,
      w: 44,
      h: 28,
      depth: 26,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '🛺',
    },
    {
      id: 'insurance-permit',
      name: { en: 'Registration, Insurance & Permit', hi: 'रजिस्ट्रेशन, बीमा व परमिट', gu: 'રજિસ્ટ્રેશન, વીમો અને પરમિટ' },
      purpose: {
        en: 'Mandatory commercial documentation to operate legally & safely.',
        hi: 'सुरक्षित व वैध संचालन के लिए आवश्यक बीमा व कागज़ात।',
        gu: 'કાયદેસર અને સુરક્ષિત કામગીરી માટે જરૂરી વીમો.',
      },
      cost: 12000,
      essential: true,
      selected: true,
      x: 64,
      y: 16,
      w: 24,
      h: 22,
      depth: 14,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '📄',
    },
    {
      id: 'tarp-ropes',
      name: { en: 'Waterproof Tarp, Ropes & Tools', hi: 'तिरपाल, रस्सी व टूलकिट', gu: 'તાડપત્રી, દોરડા અને ટૂલકિટ' },
      purpose: {
        en: 'Keeps goods dry in monsoon & handles minor roadside fixes.',
        hi: 'बारिश में माल सुरक्षित रखने और छोटे रिपेयर के लिए।',
        gu: 'વરસાદમાં માલ બચાવવા અને નાના રિપેર માટે.',
      },
      cost: 6000,
      essential: true,
      selected: true,
      x: 14,
      y: 52,
      w: 32,
      h: 20,
      depth: 12,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🧰',
    },
    {
      id: 'charge-float',
      name: { en: 'Charger Setup & First-Month Fuel', hi: 'चार्जिंग पॉइंट / शुरुआती ईंधन', gu: 'ચાર્જિંગ / શરૂઆતનું ઈંધણ' },
      purpose: {
        en: 'Safe home charging meter or initial diesel/CNG operating reserve.',
        hi: 'पहले महीने का चार्जिंग या ईंधन व टायर देखभाल बजट।',
        gu: 'પહેલા મહિનાનું ચાર્જિંગ અથવા ઈંધણ ખર્ચ.',
      },
      cost: 9000,
      essential: true,
      selected: true,
      x: 54,
      y: 50,
      w: 32,
      h: 20,
      depth: 16,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '⛽',
    },
  ],
  'other-rural': [
    {
      id: 'trade-tools',
      name: { en: 'Core Trade Equipment / Toolkit', hi: 'मुख्य कार्य उपकरण / टूलकिट', gu: 'મુખ્ય કામના સાધનો / ટૂલકિટ' },
      purpose: {
        en: 'Primary machines or hand tools tailored to your specific local trade.',
        hi: 'सैलून, वेल्डिंग, लॉन्ड्री या हस्तशिल्प के मुख्य उपकरण।',
        gu: 'સલૂન, વેલ્ડિંગ, લોન્ડ્રી કે હસ્તકલાના મુખ્ય સાધનો.',
      },
      cost: 20000,
      essential: true,
      selected: true,
      x: 12,
      y: 14,
      w: 36,
      h: 24,
      depth: 20,
      color: '#475569',
      topColor: '#94A3B8',
      sideColor: '#1E293B',
      emoji: '🛠️',
    },
    {
      id: 'workspace-fitout',
      name: { en: 'Workstation, Seating & Signage', hi: 'वर्कटेबल, बैठने की जगह व बोर्ड', gu: 'ટેબલ, બેઠક અને સાઇનબોર્ડ' },
      purpose: {
        en: 'Clean organized spot with lighting and clear service rate card.',
        hi: 'साफ जगह, रोशनी और तय रेट-लिस्ट से ग्राहकों का भरोसा बढ़ता है।',
        gu: 'ચોખ્ખી જગ્યા અને નિશ્ચિત ભાવ-પત્રકથી વિશ્વાસ વધે છે.',
      },
      cost: 10000,
      essential: true,
      selected: true,
      x: 56,
      y: 16,
      w: 30,
      h: 20,
      depth: 16,
      color: '#D9821E',
      topColor: '#F4A340',
      sideColor: '#9E5C10',
      emoji: '🪑',
    },
    {
      id: 'consumables',
      name: { en: 'Initial Consumables / Raw Stock', hi: 'शुरुआती सामग्री व कच्चा माल', gu: 'શરૂઆતી સામગ્રી અને કાચો માલ' },
      purpose: {
        en: 'First month of supplies needed to serve customers smoothly.',
        hi: 'पहले महीने की ज़रूरी कार्य सामग्री का स्टॉक।',
        gu: 'પહેલા મહિનાની જરૂરી કામગીરી સામગ્રી.',
      },
      cost: 8000,
      essential: true,
      selected: true,
      x: 16,
      y: 50,
      w: 32,
      h: 20,
      depth: 14,
      color: '#176B45',
      topColor: '#34A873',
      sideColor: '#0F4D31',
      emoji: '📦',
    },
    {
      id: 'safety-power',
      name: { en: 'Power Extension & Safety Kit', hi: 'बिजली बोर्ड व सुरक्षा किट', gu: 'વીજળી બોર્ડ અને સલામતી કિટ' },
      purpose: {
        en: 'Safe wiring, gloves/apron and UPI QR stand for daily cashless receipts.',
        hi: 'सुरक्षित वायरिंग, सुरक्षा उपकरण और UPI QR भुगतान सुविधा।',
        gu: 'સુરક્ષિત વાયરિંગ, સલામતી સાધનો અને UPI QR.',
      },
      cost: 4000,
      essential: false,
      selected: true,
      x: 56,
      y: 50,
      w: 28,
      h: 18,
      depth: 12,
      color: '#0284C7',
      topColor: '#7DD3FC',
      sideColor: '#0369A1',
      emoji: '🔌',
    },
  ],
};

export const BusinessSetupVisualizer: React.FC<{
  defaultScene?: string;
  onApplyTotal?: (totalCost: number, items: EquipmentSelectionItem[]) => void;
}> = ({ defaultScene = 'grocery', onApplyTotal }) => {
  const { language, updateDraft } = useApp();
  const initialScene = resolveScene(defaultScene);
  const [scene, setScene] = useState<VisualizerScene>(initialScene);
  const [itemsByScene, setItemsByScene] = useState<Record<VisualizerScene, SceneObject[]>>(SCENE_ITEMS);
  const [activeId, setActiveId] = useState<string>(SCENE_ITEMS[initialScene][0].id);
  const [angle, setAngle] = useState<number>(0); // 0 = classic iso, 1 = front-tilt, 2 = reverse iso
  const [appliedMsg, setAppliedMsg] = useState(false);

  useEffect(() => {
    const resolved = resolveScene(defaultScene);
    setScene(resolved);
    setActiveId(SCENE_ITEMS[resolved][0].id);
    setAppliedMsg(false);
  }, [defaultScene]);

  const items = itemsByScene[scene];
  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) || items[0],
    [items, activeId]
  );

  const totalCost = items.filter((i) => i.selected).reduce((s, i) => s + i.cost, 0);

  const toggleItem = (id: string) => {
    setItemsByScene((prev) => ({
      ...prev,
      [scene]: prev[scene].map((it) => (it.id === id ? { ...it, selected: !it.selected } : it)),
    }));
    setAppliedMsg(false);
  };

  const handleApply = () => {
    const cleanItems: EquipmentSelectionItem[] = items.map(({ id, name, purpose, cost, essential, selected }) => ({
      id,
      name,
      purpose,
      cost,
      essential,
      selected,
    }));
    updateDraft({ selectedEquipment: cleanItems, equipmentTotal: totalCost });
    if (onApplyTotal) onApplyTotal(totalCost, cleanItems);
    setAppliedMsg(true);
  };

  const transformStyle =
    angle === 0
      ? 'rotateX(52deg) rotateZ(-36deg)'
      : angle === 1
      ? 'rotateX(36deg) rotateZ(-10deg)'
      : 'rotateX(52deg) rotateZ(22deg)';

  return (
    <div className="card-surface p-4 sm:p-6 space-y-4 border-2 border-forest/15">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-forest flex items-center gap-2">
            <Box className="h-5 w-5 text-saffron-dark" />
            {language === 'gu'
              ? 'ઇન્ટરેક્ટિવ 3D વ્યવસાય સેટઅપ મોડલ'
              : language === 'en'
              ? 'Interactive 3D Business Setup Visualizer'
              : 'इंटरैक्टिव 3D व्यवसाय सेटअप विज़ुअलाइज़र'}
          </h3>
          <p className="text-xs sm:text-sm text-charcoal-muted">
            {language === 'gu'
              ? 'કોઈપણ સાધન પર ટેપ કરો, અંદાજિત ખર્ચ જુઓ અને તમારા પ્લાનમાં ઉમેરો.'
              : language === 'en'
              ? 'Tap any equipment object to inspect purpose, cost & essential status.'
              : 'किसी भी उपकरण पर टैप करें, उपयोग व अनुमानित लागत जानें और प्लान में जोड़ें।'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="visualizer-scene-select" className="sr-only">
            {language === 'gu' ? 'વ્યવસાય પસંદ કરો' : language === 'en' ? 'Select business setup' : 'व्यवसाय सेटअप चुनें'}
          </label>
          <select
            id="visualizer-scene-select"
            value={scene}
            onChange={(e) => {
              const sc = resolveScene(e.target.value);
              setScene(sc);
              setActiveId(itemsByScene[sc][0].id);
              setAppliedMsg(false);
            }}
            className="rounded-xl px-3 py-2 text-xs sm:text-sm font-extrabold border-2 border-forest/25 bg-offwhite text-forest focus:outline-none focus:ring-2 focus:ring-saffron/60"
          >
            {ALL_SCENES.map((sc) => (
              <option key={sc} value={sc}>
                {lt(SCENE_LABELS[sc], language)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Interactive Isometric 3D Stage (lightweight CSS 3D — zero WebGL crash risk on budget Android) */}
        <div className="lg:col-span-7 relative rounded-2xl bg-gradient-to-br from-forest-tint/70 via-cream to-saffron-light/40 border border-forest/15 p-3 sm:p-4 flex flex-col justify-between min-h-[280px] sm:min-h-[320px] overflow-hidden">
          <div className="flex items-center justify-between z-10">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-forest border border-forest/15">
              <Layers className="h-3.5 w-3.5" />
              {lt(SCENE_LABELS[scene], language)} •{' '}
              {language === 'gu' ? '3D મોડ' : language === 'en' ? '3D Isometric' : '3D आइसोमेट्रिक'}
            </span>
            <button
              type="button"
              onClick={() => setAngle((a) => (a + 1) % 3)}
              className="inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-forest hover:text-cream px-3 py-1 text-[11px] font-extrabold text-forest border border-forest/20 transition-colors"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {language === 'gu' ? 'ફેરવો' : language === 'en' ? 'Rotate View' : 'कोण बदलें'}
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center py-4"
            style={{ perspective: '900px' }}
          >
            <div
              className="relative w-full max-w-[330px] aspect-square rounded-2xl border-4 border-forest/25 bg-amber-50/90 shadow-inner transition-transform duration-700 ease-out"
              style={{
                transform: transformStyle,
                transformStyle: 'preserve-3d',
                backgroundImage:
                  'linear-gradient(to right, rgba(23,107,69,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(23,107,69,0.08) 1px, transparent 1px)',
                backgroundSize: '20% 20%',
              }}
            >
              {items.map((obj) => {
                const isSelected = obj.selected;
                const isActive = obj.id === activeItem.id;
                return (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => setActiveId(obj.id)}
                    style={{
                      left: `${obj.x}%`,
                      top: `${obj.y}%`,
                      width: `${obj.w}%`,
                      height: `${obj.h}%`,
                      background: isSelected ? obj.topColor : '#E5E7EB',
                      borderColor: isActive ? '#26332B' : isSelected ? obj.sideColor : '#9CA3AF',
                      transform: `translateZ(${isActive ? obj.depth + 8 : isSelected ? obj.depth : 2}px)`,
                      boxShadow: `0 ${Math.max(4, Math.round(obj.depth * 0.4))}px 0 ${isSelected ? obj.sideColor : '#9CA3AF'}, 0 8px 14px rgba(0,0,0,0.22)`,
                    }}
                    className={`absolute rounded-lg border-2 flex flex-col items-center justify-center p-1 transition-all duration-300 cursor-pointer ${
                      isActive ? 'ring-4 ring-saffron/75 z-20' : 'z-10 hover:brightness-105'
                    } ${!isSelected ? 'opacity-55' : ''}`}
                    title={lt(obj.name, language)}
                  >
                    <span className="text-base sm:text-lg leading-none" aria-hidden>
                      {obj.emoji}
                    </span>
                    <span className="text-[9px] font-extrabold text-charcoal bg-white/85 rounded px-1 mt-0.5 truncate max-w-full">
                      {formatINR(obj.cost)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-[11px] font-semibold text-charcoal-muted flex items-center gap-1.5 z-10">
            <ShieldCheck className="h-3.5 w-3.5 text-forest shrink-0" />
            {language === 'gu'
              ? 'અંદાજિત સેટઅપ ખર્ચ (સ્થાનિક વેપારી પાસેથી ભાવ ચકાસો).'
              : language === 'en'
              ? 'Indicative rural setup estimates — confirm quotes from local suppliers.'
              : 'अनुमानित ग्रामीण सेटअप लागत — स्थानीय सप्लायर से कोटेशन जांचें।'}
          </div>
        </div>

        {/* Selected Object Details + Checklist */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="rounded-2xl bg-offwhite border-2 border-forest/20 p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{activeItem.emoji}</span>
                <div>
                  <h4 className="text-base font-extrabold text-charcoal leading-tight">
                    {lt(activeItem.name, language)}
                  </h4>
                  <span
                    className={`inline-block mt-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      activeItem.essential
                        ? 'bg-forest-tint text-forest'
                        : 'bg-saffron-light text-amber-950'
                    }`}
                  >
                    {activeItem.essential
                      ? language === 'gu' ? 'જરૂરી (Essential)' : language === 'en' ? 'Essential' : 'ज़रूरी (Essential)'
                      : language === 'gu' ? 'વૈકલ્પિક (Optional)' : language === 'en' ? 'Optional' : 'वैकल्पिक (Optional)'}
                  </span>
                </div>
              </div>
              <div className="text-lg font-extrabold text-forest">{formatINR(activeItem.cost)}</div>
            </div>

            <p className="text-xs sm:text-sm text-charcoal-muted leading-relaxed">
              {lt(activeItem.purpose, language)}
            </p>

            <button
              type="button"
              onClick={() => toggleItem(activeItem.id)}
              className={`w-full rounded-xl py-2 px-3 text-xs font-extrabold border-2 transition-colors ${
                activeItem.selected
                  ? 'bg-white border-forest/30 text-forest hover:bg-forest-tint'
                  : 'bg-forest text-cream border-forest'
              }`}
            >
              {activeItem.selected
                ? language === 'gu' ? '✓ પ્લાનમાં સામેલ છે (દૂર કરવા ટેપ કરો)' : language === 'en' ? '✓ Included (Tap to remove)' : '✓ प्लान में शामिल (हटाने के लिए दबाएं)'
                : language === 'gu' ? '+ પ્લાનમાં ઉમેરો' : language === 'en' ? '+ Add to Setup Plan' : '+ प्लान में जोड़ें'}
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-forest/15 p-3 space-y-1.5 flex-1">
            {items.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setActiveId(it.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors ${
                  it.id === activeItem.id ? 'bg-forest-tint font-extrabold text-forest' : 'hover:bg-offwhite text-charcoal'
                }`}
              >
                <span className={`truncate ${!it.selected ? 'line-through opacity-55' : ''}`}>
                  {it.emoji} {lt(it.name, language)}
                </span>
                <span className="shrink-0 font-bold">{formatINR(it.cost)}</span>
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-forest text-cream p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase font-bold text-saffron-light">
                {language === 'gu' ? 'કુલ પસંદ કરેલ સેટઅપ' : language === 'en' ? 'Total Selected Setup' : 'कुल चयनित सेटअप लागत'}
              </div>
              <div className="text-2xl font-extrabold">{formatINR(totalCost)}</div>
            </div>
            <button
              type="button"
              onClick={handleApply}
              className="btn-saffron !min-h-[42px] !py-2 !px-3.5 !text-xs"
            >
              {appliedMsg ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {language === 'gu' ? 'સેવ થયું!' : language === 'en' ? 'Synced!' : 'जुड़ गया!'}
                </>
              ) : (
                <>
                  {language === 'gu' ? 'રિપોર્ટમાં ઉમેરો' : language === 'en' ? 'Sync to Plan' : 'प्लान में जोड़ें'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
