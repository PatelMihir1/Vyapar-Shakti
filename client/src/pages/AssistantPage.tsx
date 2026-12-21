import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Send,
  Bot,
  User,
  Sparkles,
  RotateCcw,
  CheckCircle2,
  ArrowUpRight,
  MessageCircle,
  ClipboardList,
  Volume2,
  SlidersHorizontal,
  Compass,
  ShieldAlert,
  TrendingUp,
  MapPin,
  Brain,
  BookOpen,
  CheckSquare,
  Download,
  Trash2,
  Plus,
  HelpCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { api } from '../services/api';
import { formatINR, lt, UI_TEXT } from '../i18n/translations';
import { MicButton, SpeakButton } from '../components/VoiceControls';
import { Language } from '../types';
import {
  buildOfflineGramSathiReport,
  generateOfflineGramSathiReply,
  OfflineUnderstoodMeta,
} from '../utils/gramsathiOffline';
import {
  addLedgerEntry,
  CHECKLIST_ITEMS,
  deleteLedgerEntry,
  exportScheduleCSV,
  LedgerEntry,
  loadChecklist,
  loadLedger,
  QuizAnswers,
  rankIdeasFromQuiz,
  saveChecklist,
  summarizeLedger,
} from '../utils/gramsathiOfflineTools';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
  isStarter?: boolean;
  isStreaming?: boolean;
  source?: string;
  model?: string;
  lang?: Language;
  understood?: OfflineUnderstoodMeta;
  followUps?: string[];
}

const GRAMSATHI_SECTORS = [
  { id: 'dairy', en: 'Dairy & Milk Products', hi: 'डेयरी और दूध उत्पाद', gu: 'ડેરી અને દૂધની બનાવટો' },
  { id: 'retail', en: 'Kirana / Retail Shop', hi: 'किराना / रिटेल दुकान', gu: 'કરિયાણા / રિટેલ દુકાન' },
  { id: 'textiles', en: 'Textiles & Tailoring', hi: 'कपड़े और सिलाई', gu: 'કપડાં અને સિલાઈ' },
  { id: 'poultry', en: 'Poultry & Eggs', hi: 'मुर्गी पालन व अंडे', gu: 'પોલ્ટ્રી અને ઈંડા' },
  { id: 'agro', en: 'Flour Mill & Agro Service', hi: 'आटा चक्की व कृषि सेवा', gu: 'ઘંટી અને કૃષિ સેવા' },
  { id: 'food', en: 'Bakery, Papad & Food', hi: 'बेकरी, पापड़ व खाद्य', gu: 'બેકરી, પાપડ અને ખાદ્ય' },
  { id: 'snacks', en: 'Tea, Snacks & Tiffin', hi: 'चाय, नाश्ता व टिफिन', gu: 'ચા, નાસ્તો અને ટિફિન' },
  { id: 'beauty', en: 'Beauty Parlour & Salon', hi: 'ब्यूटी पार्लर व सैलून', gu: 'બ્યુટી પાર્લર અને સલૂન' },
  { id: 'digital', en: 'Mobile Repair & CSC', hi: 'मोबाइल रिपेयर व CSC', gu: 'મોબાઇલ રિપેર અને CSC' },
  { id: 'welding', en: 'Welding & Small Unit', hi: 'वेल्डिंग व लघु इकाई', gu: 'વેલ્ડિંગ અને લઘુ એકમ' },
  { id: 'organic', en: 'Vermicompost & Organic', hi: 'वर्मीकम्पोस्ट व जैविक', gu: 'વર્મીકમ્પોસ્ટ અને ઓર્ગેનિક' },
  { id: 'handicraft', en: 'Handicrafts & Artisan', hi: 'हस्तशिल्प व कला', gu: 'હસ્તકલા અને કારીગરી' },
  { id: 'water', en: 'RO Water Plant', hi: 'RO पानी प्लांट', gu: 'RO પાણી પ્લાન્ટ' },
  { id: 'goat', en: 'Goat Rearing', hi: 'बकरी पालन', gu: 'બકરી પાલન' },
];

type AssistantTab = 'chat' | 'plan' | 'quiz' | 'hisab' | 'checklist' | 'voice';

export const AssistantPage: React.FC = () => {
  const { language, draft, setLastHelpText, systemStatus } = useApp();
  const {
    speak,
    stopSpeaking,
    availableVoices,
    voiceSettings,
    updateVoiceSettings,
    hasNativeVoiceForLanguage,
    voiceError,
    clearError,
  } = useVoice();
  const [params] = useSearchParams();

  const [tab, setTab] = useState<AssistantTab>('chat');

  const initialGreeting =
    language === 'gu'
      ? 'નમસ્તે! હું ગ્રામસાથી AI છું (100% ઓફલાઈન તૈયાર). ઈન્ટરનેટ વગર પણ હું તમારી સમસ્યા સમજીને લોન, હપ્તા, જામીન, ઉધારી, રોડમેપ અને ગામના ધંધા વિશે સાચો જવાબ આપીશ.'
      : language === 'en'
      ? 'Namaste! I am GramSathi AI (100% Offline Ready). Even with zero internet, I understand your question first and guide you on loans, EMI, collateral, udhaar, SHG benefits, village reports, and daily Hisab.'
      : 'नमस्ते! मैं ग्रामसाथी AI हूँ (100% ऑफ़लाइन तैयार)। बिना इंटरनेट भी मैं आपकी समस्या समझकर लोन, किस्त, जमानत, उधारी, रोडमैप और गाँव के व्यापार की सटीक सलाह देती हूँ।';

  const starterFollowUps =
    language === 'gu'
      ? [
          'મારી પાસે ₹50,000 છે. હું મારા ગામમાં કયો વ્યવસાય શરૂ કરી શકું?',
          'શું લોન માટે જામીન કે મિલકત ગીરો જોઈએ?',
        ]
      : language === 'en'
      ? [
          'I have ₹50,000. Which business can I start in my village?',
          'Do I need collateral or guarantee for a loan?',
        ]
      : [
          'मेरे पास ₹50,000 हैं। गाँव में कौन सा व्यवसाय शुरू करूँ?',
          'क्या लोन के लिए जमीन गिरवी या जमानत रखनी होगी?',
        ];

  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'assistant',
      content: initialGreeting,
      followUps: starterFollowUps,
      isStarter: true,
      model: 'GramSathi AI (100% Offline)',
      lang: language,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  // Plan & Roadmap state (100% instant offline computation)
  const [planSector, setPlanSector] = useState<string>(draft.businessType || 'dairy');
  const [planMargin, setPlanMargin] = useState<number>(draft.availableMargin || 100000);
  const [planLocation, setPlanLocation] = useState<string>(draft.locationName || 'Anand, Gujarat');

  // Quiz state (100% offline)
  const [quizAnswers, setQuizAnswers] = useState<QuizAnswers>({
    space: draft.hasSpace ? 'home' : 'road',
    animals: 'yes',
    skill: 'farming',
    speed: 'daily',
    women: 'no',
  });

  // Hisab / Khata Ledger state (100% localStorage)
  const [ledger, setLedger] = useState<LedgerEntry[]>(() => loadLedger());
  const [ledgerType, setLedgerType] = useState<'sale' | 'expense' | 'udhaar'>('sale');
  const [ledgerAmount, setLedgerAmount] = useState<string>('');
  const [ledgerNote, setLedgerNote] = useState<string>('');

  // Loan Checklist state (100% localStorage)
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => loadChecklist());

  const endRef = useRef<HTMLDivElement | null>(null);
  const didAutoAsk = useRef(false);
  const streamTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.isStarter ? { ...m, content: initialGreeting, followUps: starterFollowUps, lang: language } : m))
    );
    setLastHelpText(initialGreeting);
  }, [language]);

  const buildPlanContext = () => ({
    locationName: draft.locationName || planLocation,
    radiusKm: draft.radiusKm,
    availableMargin: draft.availableMargin || planMargin,
    businessType: draft.businessType || planSector,
    selectedBusiness: draft.selectedBusinessTitle,
    hasSpace: draft.hasSpace,
    dailyCustomers: draft.dailyCustomers,
    sellingPrice: draft.sellingPrice,
    productCost: draft.productCost,
    rent: draft.rent,
    electricity: draft.electricity,
    transport: draft.transport,
    employees: draft.employees,
    otherExpenses: draft.otherExpenses,
    observedHouseholds: draft.observedHouseholds,
    observedCompetitorsCount: draft.observedCompetitorsCount,
  });

  // Instant 100% offline Village Plan & Report
  const planData = useMemo(
    () => buildOfflineGramSathiReport(planLocation, planSector, Math.max(1000, Number(planMargin) || 100000), language, buildPlanContext()),
    [planLocation, planSector, planMargin, language, draft.observedHouseholds, draft.observedCompetitorsCount]
  );

  // Instant 100% offline 5-Question Quiz Ranking
  const quizResult = useMemo(
    () => rankIdeasFromQuiz(quizAnswers, Math.max(1000, Number(planMargin) || 100000), language),
    [quizAnswers, planMargin, language]
  );

  // Instant 100% offline Hisab summary vs EMI target
  const hisabSummary = useMemo(
    () => summarizeLedger(ledger, planData.loan.quarterlyInstallment),
    [ledger, planData.loan.quarterlyInstallment]
  );

  const checklistDoneCount = CHECKLIST_ITEMS.filter((it) => checklist[it.id]).length;

  const streamReply = (fullReply: string, meta: { model: string; source: string; lang: Language; understood?: OfflineUnderstoodMeta; followUps: string[] }, autoSpeak: boolean) => {
    const words = fullReply.split(/(\s+)/);
    const chunkSize = Math.max(3, Math.ceil(words.length / 22));
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: '',
        isStreaming: true,
        source: meta.source,
        model: meta.model,
        lang: meta.lang,
        understood: meta.understood,
        followUps: [],
      },
    ]);

    if (autoSpeak && fullReply) {
      speak(fullReply, meta.lang);
    }

    let idx = 0;
    if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    streamTimerRef.current = window.setInterval(() => {
      idx += chunkSize;
      const done = idx >= words.length;
      const shown = done ? fullReply : words.slice(0, idx).join('');
      setMessages((prev) => {
        const copy = [...prev];
        const last = copy[copy.length - 1];
        if (last && last.role === 'assistant' && !last.isError && !last.isStarter) {
          copy[copy.length - 1] = {
            ...last,
            content: shown,
            isStreaming: !done,
            followUps: done ? meta.followUps : [],
          };
        }
        return copy;
      });
      if (done && streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
      }
    }, 18);
  };

  const sendMessage = async (text: string, autoSpeak = false) => {
    const clean = text.trim();
    if (!clean || sending) return;
    setInput('');

    const historyToSend = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: 'user', content: clean }]);
    setSending(true);

    // 100% OFFLINE FIRST: Only hit backend API if a hosted LLM key is explicitly configured AND browser is online
    if (systemStatus.aiConfigured && typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const res = await api.aiChat({
          message: clean,
          language,
          sessionId: draft.planId || 'guest-session',
          history: historyToSend,
          planContext: buildPlanContext(),
        });
        setSending(false);
        streamReply(
          res.reply || '',
          {
            model: res.model || 'GramSathi AI',
            source: res.source,
            lang: res.understood?.detectedLanguage || language,
            understood: res.understood as OfflineUnderstoodMeta | undefined,
            followUps: (res.suggestedFollowUps || []).slice(0, 2),
          },
          autoSpeak
        );
        return;
      } catch {
        // Seamless instant fallback to 100% offline browser GramSathi AI v3!
      }
    }

    // 100% OFFLINE LOCAL ENGINE (zero network, zero server required!)
    const localRes = generateOfflineGramSathiReply(clean, language, historyToSend, buildPlanContext());
    setSending(false);
    streamReply(
      localRes.reply,
      {
        model: localRes.model,
        source: localRes.source,
        lang: localRes.understood.detectedLanguage,
        understood: localRes.understood,
        followUps: localRes.suggestedFollowUps,
      },
      autoSpeak
    );
  };

  useEffect(() => {
    if (tab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, tab]);

  useEffect(() => {
    const q = params.get('q');
    if (q && !didAutoAsk.current) {
      didAutoAsk.current = true;
      sendMessage(q);
    }
    setLastHelpText(initialGreeting);
  }, []);

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant' && !m.isError && m.content.trim());

  const quickChips =
    language === 'gu'
      ? [
          'માર્જિન મની શું છે?',
          'શું જામીન જોઈએ?',
          'ઉધારીથી કેમ બચવું?',
          'મહિલાઓ અને સખી મંડળ માટે લાભ',
          'દુકાન વગર ઘરેથી ધંધો',
          'હપ્તો ન ભરાય તો શું થાય?',
          'મારો ત્રિમાસિક હપ્તો બતાવો',
          'FSSAI ફૂડ લાયસન્સ',
          'પશુ / દુકાન વીમો',
        ]
      : language === 'en'
      ? [
          'What is margin money?',
          'Do I need collateral?',
          'How to avoid udhaar loss?',
          'Women & SHG benefits',
          'Home business without a shop',
          'What if I miss an EMI?',
          'Show my quarterly EMI',
          'FSSAI food license',
          'Cattle / shop insurance',
        ]
      : [
          'मार्जिन मनी क्या है?',
          'क्या जमीन गिरवी रखनी होगी?',
          'उधार से कैसे बचें?',
          'महिला व सखी मंडल लाभ',
          'बिना दुकान घर से काम',
          'किस्त न भर पाएं तो क्या हो?',
          'मेरी तिमाही किस्त बताएं',
          'FSSAI फूड लाइसेंस',
          'पशु / दुकान बीमा',
        ];

  const langTestPhrase: Record<Language, string> = {
    en: 'Namaste! I am GramSathi AI working 100 percent offline. With 1,00,000 rupees margin, you can start a 10,00,000 rupee project at 8% interest.',
    hi: 'नमस्ते! मैं ग्रामसाथी AI हूँ और 100 प्रतिशत ऑफ़लाइन चलती हूँ। ₹1,00,000 की बचत से आप 8% ब्याज पर ₹10,00,000 का व्यवसाय शुरू कर सकते हैं।',
    gu: 'નમસ્તે! હું ગ્રામસાથી AI છું અને 100 ટકા ઓફલાઈન ચાલું છું. ₹1,00,000 ની બચતથી તમે 8% વ્યાજે ₹10,00,000 નો ધંધો શરૂ કરી શકો છો.',
  };

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-6 py-4 sm:py-7 space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-forest flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-saffron-dark" />
            <span>{language === 'gu' ? 'ગ્રામસાથી AI' : language === 'hi' ? 'ग्रामसाथी AI' : 'GramSathi AI'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-muted">
            {language === 'gu'
              ? '100% ઓફલાઈન • પહેલા તમારી સમસ્યા સમજે, પછી સરળ ભાષામાં જવાબ આપે'
              : language === 'en'
              ? '100% Offline Ready • Understands your question first across EN / HI / GU'
              : '100% ऑफ़लाइन • पहले आपकी समस्या समझती है, फिर सटीक जवाब देती है'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="badge-verified">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {language === 'gu' ? '100% ઓફલાઈન AI' : language === 'en' ? '100% Offline Ready' : '100% ऑफ़लाइन तैयार'}
          </span>
          {tab === 'chat' && lastAssistant && (
            <button
              type="button"
              onClick={() => speak(lastAssistant.content, lastAssistant.lang || language)}
              className="btn-secondary !min-h-[38px] !py-1.5 !px-3 !text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lt(UI_TEXT.common.repeat, language)}
            </button>
          )}
        </div>
      </div>

      {/* 6 Offline Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'chat' as const, icon: MessageCircle, label: { en: 'Ask AI', hi: 'AI से पूछें', gu: 'AI ને પૂછો' } },
            { id: 'plan' as const, icon: ClipboardList, label: { en: 'Plan & CSV', hi: 'योजना व CSV', gu: 'યોજના/CSV' } },
            { id: 'quiz' as const, icon: HelpCircle, label: { en: 'Find Idea', hi: 'आइडिया खोजें', gu: 'આઈડિયા શોધો' } },
            { id: 'hisab' as const, icon: BookOpen, label: { en: 'Hisab', hi: 'हिसाब (Khata)', gu: 'હિસાબ' } },
            { id: 'checklist' as const, icon: CheckSquare, label: { en: 'Checklist', hi: 'दस्तावेज़ जाँच', gu: 'ચેકલિસ્ટ' } },
            { id: 'voice' as const, icon: SlidersHorizontal, label: { en: 'Voice', hi: 'आवाज़', gu: 'અવાજ' } },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold border-2 transition-colors ${
                tab === item.id
                  ? 'bg-forest text-cream border-forest shadow-sm'
                  : 'bg-white text-charcoal border-forest/15 hover:bg-forest-tint'
              }`}
            >
              <Icon className="h-4 w-4" />
              {lt(item.label, language)}
            </button>
          );
        })}
      </div>

      {/* Gentle Voice Notice Banner */}
      {voiceError && (
        <div className="rounded-2xl bg-amber-50 border border-saffron/60 px-3.5 py-2.5 text-xs sm:text-sm text-amber-950 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-saffron-dark shrink-0" />
            <span>{voiceError}</span>
          </div>
          <button type="button" onClick={clearError} className="text-xs font-extrabold underline shrink-0">
            {language === 'gu' ? 'બંધ કરો' : language === 'en' ? 'Dismiss' : 'हटाएं'}
          </button>
        </div>
      )}

      {/* TAB 1: CHAT (100% Offline) */}
      {tab === 'chat' && (
        <div className="card-surface flex flex-col h-[calc(100dvh-260px)] min-h-[420px] max-h-[650px] sm:h-[580px] overflow-hidden border-2 border-forest/15">
          <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 bg-offwhite/60">
            {messages.map((m, idx) => (
              <div key={idx} className="space-y-2">
                <div className={`flex items-start gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-cream shadow-sm">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line leading-relaxed shadow-sm ${
                      m.role === 'user'
                        ? 'bg-forest text-cream rounded-tr-sm'
                        : m.isError
                        ? 'bg-amber-50 text-amber-950 border border-saffron rounded-tl-sm'
                        : 'bg-white text-charcoal border border-forest/10 rounded-tl-sm'
                    }`}
                  >
                    {m.role === 'assistant' && m.understood && !m.isError && (
                      <div className="mb-2 inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-forest-tint/85 border border-forest/15 px-2.5 py-1 text-[11px] font-bold text-forest">
                        <Brain className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {m.lang === 'gu' ? 'સમજ્યા:' : m.lang === 'hi' ? 'समझा गया:' : 'Understood:'}{' '}
                          {lt(m.understood.summary, m.lang || language)}
                        </span>
                      </div>
                    )}
                    <div>{m.content}</div>
                    {m.role === 'assistant' && !m.isError && !m.isStreaming && m.content.trim() && (
                      <div className="mt-2 pt-2 border-t border-forest/10 flex flex-wrap items-center justify-between gap-2">
                        <SpeakButton text={m.content} compact langOverride={m.lang || language} />
                        {m.model && <span className="text-[10px] font-bold text-forest">{m.model}</span>}
                      </div>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-saffron text-charcoal shadow-sm">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>

                {m.role === 'assistant' && !m.isError && m.followUps && m.followUps.length > 0 && (
                  <div className="pl-10 flex flex-col sm:flex-row flex-wrap gap-1.5">
                    <div className="w-full text-[10px] font-bold uppercase tracking-wide text-charcoal-muted">
                      {language === 'gu' ? 'આગળ પૂછી શકો છો:' : language === 'en' ? 'Suggested next questions:' : 'आगे पूछ सकते हैं:'}
                    </div>
                    {m.followUps.slice(0, 2).map((q, qIdx) => (
                      <button
                        key={qIdx}
                        type="button"
                        onClick={() => sendMessage(q)}
                        disabled={sending}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-forest/25 bg-forest-tint/80 hover:bg-forest hover:text-cream px-3 py-2 text-left text-xs font-bold text-forest transition-colors disabled:opacity-50"
                      >
                        <span>{q}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 pl-10 text-sm font-semibold text-forest animate-pulse">
                {language === 'gu' ? 'સમજી રહ્યા છીએ...' : language === 'en' ? 'Understanding...' : 'समझ रही हूँ...'}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="px-2.5 py-2 bg-white border-t border-forest/10 flex gap-1.5 overflow-x-auto">
            {quickChips.map((chip, cIdx) => (
              <button
                key={cIdx}
                type="button"
                onClick={() => sendMessage(chip)}
                disabled={sending}
                className="shrink-0 rounded-full bg-offwhite border border-forest/20 hover:bg-forest-tint px-3 py-1.5 text-[11px] font-bold text-charcoal whitespace-nowrap"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input, false);
            }}
            className="p-2.5 sm:p-3 bg-white border-t border-forest/10 flex items-center gap-2"
          >
            <MicButton onResult={(spoken) => sendMessage(spoken, true)} label="" size="md" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'gu'
                  ? 'ઈન્ટરનેટ વગર કોઈપણ પ્રશ્ન લખો...'
                  : language === 'en'
                  ? 'Ask offline in EN / HI / GU (loans, udhaar, ideas, risks)...'
                  : 'बिना इंटरनेट कुछ भी पूछें (हिन्दी / ગુજરાતી / EN)...'
              }
              className="input-friendly !min-h-[46px] !py-2 flex-1"
            />
            <button type="submit" disabled={sending || !input.trim()} className="btn-primary !min-h-[46px] !px-4">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: VILLAGE PLAN, ROADMAP & OFFLINE CSV */}
      {tab === 'plan' && (
        <div className="space-y-4">
          <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? 'ગામ / જિલ્લો' : language === 'en' ? 'Village / District' : 'गाँव / जिला'}
              </label>
              <input
                type="text"
                value={planLocation}
                onChange={(e) => setPlanLocation(e.target.value)}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? 'તમારી બચત (₹)' : language === 'en' ? 'Available Margin (₹)' : 'उपलब्ध बचत (₹)'}
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={planMargin}
                onChange={(e) => setPlanMargin(Number(e.target.value) || 0)}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? 'વ્યવસાય શ્રેણી (14)' : language === 'en' ? 'Sector (14 Trades)' : 'व्यवसाय श्रेणी (14)'}
              </label>
              <select
                value={planSector}
                onChange={(e) => setPlanSector(e.target.value)}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                {GRAMSATHI_SECTORS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lt(s, language)}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => exportScheduleCSV(planData.loan, planData.report.sectorName, planData.report.location)}
              className="btn-primary !min-h-[42px] !py-2 text-sm"
            >
              <Download className="h-4 w-4" />
              {language === 'gu' ? 'CSV ડાઉનલોડ' : language === 'en' ? 'Export CSV' : 'CSV डाउनलोड'}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'પ્રોજેક્ટ ખર્ચ' : language === 'en' ? 'Project Cost' : 'परियोजना लागत'}</div>
              <div className="text-xl font-extrabold text-forest mt-1">{formatINR(planData.loan.projectCost)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'સંભવિત લોન (90%)' : language === 'en' ? 'Eligible Loan' : 'संभावित लोन'}</div>
              <div className="text-xl font-extrabold text-forest mt-1">{formatINR(planData.loan.potentialLoan)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'ત્રિમાસિક હપ્તો' : language === 'en' ? 'Quarterly EMI' : 'तिमाही किस्त'}</div>
              <div className="text-xl font-extrabold text-saffron-dark mt-1">{formatINR(planData.loan.quarterlyInstallment)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'અંદાજિત બચત/મહિને' : language === 'en' ? 'Est. Surplus / mo' : 'मासिक बचत अनुमान'}</div>
              <div className="text-xl font-extrabold text-charcoal mt-1">{formatINR(planData.capitalSplit.estMonthlySurplusAfterEmi)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-forest flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-saffron-dark" />
                  {language === 'gu' ? 'સુરક્ષિત બજેટ વહેંચણી' : language === 'en' ? 'Safe Capital Allocation' : 'सुरक्षित बजट विभाजन'}
                </h2>
                <SpeakButton compact text={`${planData.report.sectorName}. ${planData.report.marketReach.summary} ${planData.report.competitors.summary}`} />
              </div>
              {[
                { label: { en: 'Setup & Equipment', hi: 'मशीन व सेटअप', gu: 'મશીન અને સાધનો' }, val: planData.capitalSplit.fixedAssets, pct: planData.capitalSplit.fixedAssetsPct, bar: 'bg-forest' },
                { label: { en: 'Working Capital', hi: 'कार्यशील पूंजी', gu: 'કાર્યશીલ મૂડી' }, val: planData.capitalSplit.workingCapital, pct: planData.capitalSplit.workingCapitalPct, bar: 'bg-saffron-dark' },
                { label: { en: 'Emergency Buffer', hi: 'आपातकालीन बचत', gu: 'કટોકટી બચત' }, val: planData.capitalSplit.emergencyReserve, pct: planData.capitalSplit.emergencyReservePct, bar: 'bg-emerald-600' },
                { label: { en: 'Licences & Transport', hi: 'लाइसेंस व ढुलाई', gu: 'લાયસન્સ અને પરિવહન' }, val: planData.capitalSplit.setupLicense, pct: planData.capitalSplit.setupLicensePct, bar: 'bg-slate-600' },
              ].map((row, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>{lt(row.label, language)} ({row.pct}%)</span>
                    <span className="text-forest">{formatINR(row.val)}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-forest-tint overflow-hidden">
                    <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-xs text-charcoal-muted pt-1">
                <MapPin className="h-3.5 w-3.5 inline mr-1 text-forest" />
                {planData.report.marketReach.summary}
              </p>
            </div>

            <div className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-forest flex items-center gap-2">
                  <Compass className="h-5 w-5 text-saffron-dark" />
                  {planData.report.sectorIcon} {language === 'gu' ? '5 પગલાંનો રોડમેપ' : language === 'en' ? '5-Step Rural Roadmap' : '5-कदम ग्रामीण रोडमैप'}
                </h2>
                <SpeakButton compact text={planData.report.roadmap.join('. ')} />
              </div>
              <ol className="space-y-2 text-xs sm:text-sm text-charcoal">
                {planData.report.roadmap.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-xl bg-offwhite p-2.5 border border-forest/10">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest text-cream text-xs font-extrabold">{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="card-surface p-5 space-y-2.5 border border-saffron/40 bg-amber-50/40">
            <h3 className="text-sm sm:text-base font-extrabold text-amber-950 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-saffron-dark" />
              {language === 'gu' ? 'મુખ્ય જોખમો અને ઉપાય' : language === 'en' ? 'Key Local Risks & Safety Steps' : 'मुख्य स्थानीय जोखिम व बचाव'}
            </h3>
            <p className="text-xs sm:text-sm text-charcoal">{planData.report.threats.seasonalRisk}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {planData.report.threats.mitigation.map((m, i) => (
                <div key={i} className="rounded-xl bg-white p-2.5 text-xs font-semibold text-charcoal border border-saffron/30">• {m}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 5-QUESTION OFFLINE BUSINESS IDEA QUIZ */}
      {tab === 'quiz' && (
        <div className="space-y-4">
          <div className="card-surface p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? '1. જગ્યા કેવી છે?' : language === 'en' ? '1. Where will you work?' : '1. जगह कैसी है?'}
              </label>
              <select
                value={quizAnswers.space}
                onChange={(e) => setQuizAnswers((a) => ({ ...a, space: e.target.value as 'home' | 'road' }))}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="home">{language === 'gu' ? 'ઘરેથી (દુકાન વગર)' : language === 'en' ? 'From home (no shop rent)' : 'घर से (बिना दुकान)'}</option>
                <option value="road">{language === 'gu' ? 'મુખ્ય રસ્તાની દુકાન' : language === 'en' ? 'Road-facing shop' : 'मुख्य सड़क पर दुकान'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? '2. પશુપાલન ગમે?' : language === 'en' ? '2. Comfortable with livestock?' : '2. पशुपालन में रुचि?'}
              </label>
              <select
                value={quizAnswers.animals}
                onChange={(e) => setQuizAnswers((a) => ({ ...a, animals: e.target.value as 'yes' | 'no' }))}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="yes">{language === 'gu' ? 'હા, વાંધો નથી' : language === 'en' ? 'Yes' : 'हाँ'}</option>
                <option value="no">{language === 'gu' ? 'ના' : language === 'en' ? 'No' : 'नहीं'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? '3. તમારી આવડત?' : language === 'en' ? '3. Your strongest skill?' : '3. आपकी मुख्य रुचि?'}
              </label>
              <select
                value={quizAnswers.skill}
                onChange={(e) => setQuizAnswers((a) => ({ ...a, skill: e.target.value as QuizAnswers['skill'] }))}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="farming">{language === 'gu' ? 'ખેતી / પશુપાલન' : language === 'en' ? 'Farming / Animals' : 'खेती / पशुपालन'}</option>
                <option value="selling">{language === 'gu' ? 'વેચાણ / દુકાનદારી' : language === 'en' ? 'Retail / Selling' : 'बिक्री / दुकानदारी'}</option>
                <option value="craft">{language === 'gu' ? 'સિલાઈ / ખાદ્ય / હસ્તકલા' : language === 'en' ? 'Craft / Food / Tailoring' : 'सिलाई / खाद्य / कला'}</option>
                <option value="tech">{language === 'gu' ? 'ટેકનિકલ / રિપેર / મશીન' : language === 'en' ? 'Tech / Repair / Machines' : 'तकनीकी / रिपेयर / मशीन'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? '4. આવક કેવી જોઈએ?' : language === 'en' ? '4. Income style?' : '4. कमाई का तरीका?'}
              </label>
              <select
                value={quizAnswers.speed}
                onChange={(e) => setQuizAnswers((a) => ({ ...a, speed: e.target.value as 'daily' | 'batch' }))}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="daily">{language === 'gu' ? 'રોજિંદી રોકડ આવક' : language === 'en' ? 'Daily cash flow' : 'रोज़ाना नकद कमाई'}</option>
                <option value="batch">{language === 'gu' ? 'બેચ / મોટી આવક' : language === 'en' ? 'Batch / seasonal profit' : 'बैच / सीज़न मुनाफा'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? '5. મહિલા / સખી મંડળ?' : language === 'en' ? '5. Women / SHG-led?' : '5. महिला / सखी मंडल?'}
              </label>
              <select
                value={quizAnswers.women}
                onChange={(e) => setQuizAnswers((a) => ({ ...a, women: e.target.value as 'yes' | 'no' }))}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="yes">{language === 'gu' ? 'હા' : language === 'en' ? 'Yes' : 'हाँ'}</option>
                <option value="no">{language === 'gu' ? 'ના / સામાન્ય' : language === 'en' ? 'No / General' : 'नहीं / सामान्य'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">
                {language === 'gu' ? 'બચત (₹)' : language === 'en' ? 'Margin Budget (₹)' : 'उपलब्ध बचत (₹)'}
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={planMargin}
                onChange={(e) => setPlanMargin(Number(e.target.value) || 0)}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {quizResult.top3.map((idea, idx) => (
              <div key={idea.id} className="card-surface p-4 border-2 border-forest/20 space-y-2">
                <div className="flex items-start justify-between">
                  <div className="text-2xl">{idea.icon}</div>
                  <span className="rounded-full bg-forest-tint text-forest px-2.5 py-0.5 text-xs font-extrabold">
                    #{idx + 1} • {idea.fit}/100
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-charcoal">{idea.name}</h3>
                <div className="text-xs font-bold text-saffron-dark">
                  ~{idea.marginPct}% {language === 'gu' ? 'નફો' : language === 'en' ? 'net margin' : 'शुद्ध लाभ'} • ~{idea.breakEven} {language === 'gu' ? 'મહિના' : language === 'en' ? 'mo' : 'माह'}
                </div>
                <ul className="space-y-1 text-xs text-charcoal-muted">
                  {idea.reasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    setPlanSector(idea.id);
                    setTab('plan');
                  }}
                  className="btn-secondary !w-full !min-h-[38px] !py-1.5 !text-xs"
                >
                  {language === 'gu' ? 'પૂરો પ્લાન જુઓ' : language === 'en' ? 'Open Full Plan' : 'पूरा प्लान देखें'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: OFFLINE DAILY HISAB (KHATA LEDGER) */}
      {tab === 'hisab' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'આજનું વેચાણ' : language === 'en' ? "Today's Sales" : 'आज की बिक्री'}</div>
              <div className="text-xl font-extrabold text-forest mt-1">{formatINR(hisabSummary.todaySales)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'માસિક નફો' : language === 'en' ? 'Month Profit' : 'मासिक लाभ'}</div>
              <div className="text-xl font-extrabold text-forest mt-1">{formatINR(hisabSummary.monthProfit)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'બાકી ઉધારી' : language === 'en' ? 'Pending Udhaar' : 'कुल उधारी'}</div>
              <div className="text-xl font-extrabold text-rose-600 mt-1">{formatINR(hisabSummary.totalUdhaar)}</div>
            </div>
            <div className="card-surface p-4">
              <div className="text-[11px] font-bold text-charcoal-muted">{language === 'gu' ? 'EMI લક્ષ્ય (માસિક)' : language === 'en' ? 'Monthly EMI Goal' : 'मासिक किस्त लक्ष्य'}</div>
              <div className="text-xl font-extrabold text-saffron-dark mt-1">{hisabSummary.emiProgressPct}%</div>
              <div className="h-2 w-full rounded-full bg-forest-tint mt-1.5 overflow-hidden">
                <div className="h-full bg-forest rounded-full" style={{ width: `${hisabSummary.emiProgressPct}%` }} />
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const updated = addLedgerEntry(ledgerType, Number(ledgerAmount), ledgerNote);
              setLedger(updated);
              setLedgerAmount('');
              setLedgerNote('');
            }}
            className="card-surface p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
          >
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">{language === 'gu' ? 'પ્રકાર' : language === 'en' ? 'Type' : 'प्रकार'}</label>
              <select
                value={ledgerType}
                onChange={(e) => setLedgerType(e.target.value as 'sale' | 'expense' | 'udhaar')}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              >
                <option value="sale">{language === 'gu' ? 'વેચાણ (+)' : language === 'en' ? 'Sale (+)' : 'बिक्री (+)'}</option>
                <option value="expense">{language === 'gu' ? 'ખર્ચ (-)' : language === 'en' ? 'Expense (-)' : 'खर्च (-)'}</option>
                <option value="udhaar">{language === 'gu' ? 'ઉધારી' : language === 'en' ? 'Udhaar (Credit)' : 'उधार'}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">{language === 'gu' ? 'રકમ (₹)' : language === 'en' ? 'Amount (₹)' : 'रकम (₹)'}</label>
              <input
                type="number"
                min={1}
                value={ledgerAmount}
                onChange={(e) => setLedgerAmount(e.target.value)}
                placeholder="500"
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal-muted block mb-1">{language === 'gu' ? 'નોંધ' : language === 'en' ? 'Note' : 'विवरण'}</label>
              <input
                type="text"
                value={ledgerNote}
                onChange={(e) => setLedgerNote(e.target.value)}
                placeholder={language === 'gu' ? 'જેમ કે: દૂધ વેચાણ' : language === 'en' ? 'e.g. Morning milk' : 'जैसे: सुबह दूध बिक्री'}
                className="input-friendly !min-h-[42px] !py-1.5 text-sm"
              />
            </div>
            <button type="submit" disabled={!Number(ledgerAmount)} className="btn-primary !min-h-[42px] !py-2 text-sm">
              <Plus className="h-4 w-4" />
              {language === 'gu' ? 'ઉમેરો' : language === 'en' ? 'Add Entry' : 'जोड़ें'}
            </button>
          </form>

          <div className="card-surface p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-forest">{language === 'gu' ? 'ઓફલાઈન ખાતાવહી' : language === 'en' ? 'Offline Khata Book' : 'ऑफ़लाइन खाता बही'}</h3>
              <SpeakButton
                compact
                text={
                  language === 'gu'
                    ? `આજનું વેચાણ ${formatINR(hisabSummary.todaySales)}, માસિક નફો ${formatINR(hisabSummary.monthProfit)}, બાકી ઉધારી ${formatINR(hisabSummary.totalUdhaar)}.`
                    : language === 'hi'
                    ? `आज की बिक्री ${formatINR(hisabSummary.todaySales)}, मासिक लाभ ${formatINR(hisabSummary.monthProfit)}, कुल उधारी ${formatINR(hisabSummary.totalUdhaar)}.`
                    : `Today's sales ${formatINR(hisabSummary.todaySales)}, monthly profit ${formatINR(hisabSummary.monthProfit)}, pending udhaar ${formatINR(hisabSummary.totalUdhaar)}.`
                }
              />
            </div>
            {ledger.length === 0 ? (
              <p className="text-xs text-charcoal-muted py-4 text-center">
                {language === 'gu' ? 'હજી કોઈ એન્ટ્રી નથી — ઉપરથી પહેલો હિસાબ ઉમેરો.' : language === 'en' ? 'No entries yet — saved offline right on your device.' : 'अभी कोई एंट्री नहीं — डेटा आपके फ़ोन में ऑफ़लाइन सुरक्षित रहता है।'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {ledger.map((e) => (
                  <div key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-offwhite px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`rounded-full px-2 py-0.5 font-extrabold ${
                          e.type === 'sale' ? 'bg-forest-tint text-forest' : e.type === 'expense' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {e.type.toUpperCase()}
                      </span>
                      <span className="truncate font-semibold">{e.note || e.date}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-extrabold">{formatINR(e.amount)}</span>
                      <button
                        type="button"
                        onClick={() => setLedger(deleteLedgerEntry(e.id))}
                        className="text-rose-600 hover:text-rose-800 p-1"
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: OFFLINE LOAN READINESS CHECKLIST */}
      {tab === 'checklist' && (
        <div className="card-surface p-5 space-y-4 max-w-2xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-forest">
                {language === 'gu' ? 'લોન દસ્તાવેજ તૈયારી ચેકલિસ્ટ' : language === 'en' ? 'Loan Readiness Checklist' : 'लोन आवेदन दस्तावेज़ चेकलिસ્ટ'}
              </h2>
              <p className="text-xs text-charcoal-muted">
                {checklistDoneCount} / {CHECKLIST_ITEMS.length} {language === 'gu' ? 'પૂર્ણ (ઓફલાઈન સેવ)' : language === 'en' ? 'ready (saved offline)' : 'तैयार (ऑफ़लाइन सुरक्षित)'}
              </p>
            </div>
            <span className="text-xl font-extrabold text-forest">{Math.round((checklistDoneCount / CHECKLIST_ITEMS.length) * 100)}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-forest-tint overflow-hidden">
            <div className="h-full rounded-full bg-forest transition-all" style={{ width: `${(checklistDoneCount / CHECKLIST_ITEMS.length) * 100}%` }} />
          </div>
          <div className="space-y-2">
            {CHECKLIST_ITEMS.map((item) => (
              <label
                key={item.id}
                className={`flex items-start gap-2.5 rounded-xl p-3 border cursor-pointer transition-colors ${
                  checklist[item.id] ? 'bg-forest-tint/70 border-forest/30' : 'bg-offwhite border-forest/15'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(checklist[item.id])}
                  onChange={() => {
                    const next = { ...checklist, [item.id]: !checklist[item.id] };
                    setChecklist(next);
                    saveChecklist(next);
                  }}
                  className="mt-0.5 h-4 w-4 accent-forest"
                />
                <span className={`text-sm font-semibold ${checklist[item.id] ? 'line-through text-forest' : 'text-charcoal'}`}>
                  {lt(item, language)}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: VOICE SETTINGS */}
      {tab === 'voice' && (
        <div className="card-surface p-5 sm:p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="text-lg font-extrabold text-forest flex items-center gap-2">
              <Volume2 className="h-5 w-5 text-saffron-dark" />
              {language === 'gu' ? 'ગ્રામસાથી AI અવાજ સેટિંગ્સ' : language === 'en' ? 'GramSathi AI Voice Settings' : 'ग्रामसाथी AI आवाज़ सेटिंग्स'}
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-muted mt-1">
              {language === 'gu'
                ? 'બધા "સાંભળો (Listen)" બટન માટે ભારતીય આંકડા બોલવાની ગતિ, પિચ અને અવાજ પસંદ કરો.'
                : language === 'en'
                ? 'Applies to every Listen button across Vyapar Shakti — Indian Lakh/Crore speech and 100% offline phonetic fallback.'
                : 'व्यापार शक्ति के हर "सुनें (Listen)" बटन पर लागू — सही भारतीय लाख/करोड़ उच्चारण और ऑफ़लाइन फ़ॉलबैक सहित।'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['en', 'hi', 'gu'] as Language[]).map((l) => {
              const ok = hasNativeVoiceForLanguage(l);
              return (
                <div
                  key={l}
                  className={`rounded-xl border p-2.5 text-center text-xs font-bold ${
                    ok ? 'bg-forest-tint border-forest/30 text-forest' : 'bg-amber-50 border-saffron/50 text-amber-900'
                  }`}
                >
                  <div>{l === 'en' ? 'English' : l === 'hi' ? 'हिन्दी' : 'ગુજરાતી'}</div>
                  <div className="text-[10px] mt-0.5">{ok ? '✓ Native Voice' : 'Offline Phonetic'}</div>
                </div>
              );
            })}
          </div>

          <div>
            <label className="text-xs font-bold text-charcoal-muted block mb-1">
              {language === 'gu' ? 'અવાજ પસંદ કરો' : language === 'en' ? 'Preferred Voice' : 'पसंदीदा आवाज़'}
            </label>
            <select
              value={voiceSettings.preferredVoices[language] || ''}
              onChange={(e) =>
                updateVoiceSettings({
                  preferredVoices: { ...voiceSettings.preferredVoices, [language]: e.target.value },
                })
              }
              className="input-friendly !min-h-[42px] !py-1.5 text-sm"
            >
              <option value="">{language === 'gu' ? 'ઓટો (શ્રેષ્ઠ ભારતીય અવાજ)' : language === 'en' ? 'Auto (Best Indian-friendly voice)' : 'ऑटो (सबसे स्पष्ट भारतीय आवाज़)'}</option>
              {availableVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span>{language === 'gu' ? 'ગતિ (Speed)' : language === 'en' ? 'Speed' : 'गति (Speed)'}</span>
                <span className="text-forest">{voiceSettings.rate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.25}
                step={0.05}
                value={voiceSettings.rate}
                onChange={(e) => updateVoiceSettings({ rate: Number(e.target.value) })}
                className="w-full accent-forest"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span>{language === 'gu' ? 'પિચ (Pitch)' : language === 'en' ? 'Pitch' : 'स्वर ऊँचाई (Pitch)'}</span>
                <span className="text-forest">{voiceSettings.pitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.02}
                value={voiceSettings.pitch}
                onChange={(e) => updateVoiceSettings({ pitch: Number(e.target.value) })}
                className="w-full accent-forest"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl bg-offwhite p-3 border border-forest/15 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceSettings.usePhoneticFallback}
              onChange={(e) => updateVoiceSettings({ usePhoneticFallback: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-forest"
            />
            <span className="text-xs sm:text-sm text-charcoal">
              {language === 'gu'
                ? 'હિન્દી/ગુજરાતી અવાજ ન હોય તો પણ ભારતીય ઉચ્ચારમાં વાંચો (100% ઓફલાઈન).'
                : language === 'en'
                ? 'Enable Indian phonetic fallback when native Hindi/Gujarati voices are missing (keeps every Listen button working offline).'
                : 'हिन्दी/गुजराती आवाज़ न होने पर भी सरल भारतीय उच्चारण में सुनाएँ (100% ऑफ़लाइन)।'}
            </span>
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={() => speak(langTestPhrase[language], language)} className="btn-primary !min-h-[42px] !py-2 text-sm">
              <Volume2 className="h-4 w-4" />
              {language === 'gu' ? 'અવાજ ટેસ્ટ કરો' : language === 'en' ? 'Test Voice' : 'आवाज़ टेस्ट करें'}
            </button>
            <button type="button" onClick={stopSpeaking} className="btn-secondary !min-h-[42px] !py-2 text-sm">
              {lt(UI_TEXT.common.stopListening, language)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
