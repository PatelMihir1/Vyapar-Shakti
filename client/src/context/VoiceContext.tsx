import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, X, RefreshCw, AlertCircle, Volume2, Cloud } from 'lucide-react';
import { useApp } from './AppContext';
import { api } from '../services/api';
import { Language } from '../types';
import {
  getBestVoice,
  GramVoiceSettings,
  LANG_BCP,
  loadVoiceSettings,
  prepareTextForPlayback,
  saveVoiceSettings,
} from '../utils/gramsathiSpeech';

interface VoiceContextValue {
  speechSupported: boolean;
  ttsSupported: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  lastSpokenText: string;
  voiceError: string | null;
  availableVoices: SpeechSynthesisVoice[];
  voiceSettings: GramVoiceSettings;
  updateVoiceSettings: (partial: Partial<GramVoiceSettings>) => void;
  hasNativeVoiceForLanguage: (lang: Language) => boolean;
  startListening: (onResult: (transcript: string) => void) => void;
  stopListening: () => void;
  speak: (text: string, langOverride?: Language) => void;
  pauseSpeaking: () => void;
  resumeSpeaking: () => void;
  stopSpeaking: () => void;
  repeatLast: () => void;
  clearError: () => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

const LANG_CODE: Record<Language, string> = {
  hi: 'hi-IN',
  gu: 'gu-IN',
  en: 'en-IN',
};

const cleanSpeechText = (text: string): string =>
  text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '. ')
    .replace(/\s+/g, ' ')
    .trim();

const VOICE_TEXT = {
  titleListening: {
    hi: 'बोलिए, मैं सुन रहा हूँ...',
    gu: 'બોલો, હું સાંભળી રહ્યો છું...',
    en: 'Listening... Please speak now',
  },
  titleRecordingCloud: {
    hi: 'रिकॉर्डिंग जारी है... पूरा होने पर रोकें दबाएं',
    gu: 'રેકોર્ડિંગ ચાલુ છે... પૂર્ણ થાય ત્યારે રોકો દબાવો',
    en: 'Recording for cloud voice... Press Stop when done',
  },
  titleTranscribing: {
    hi: 'आपकी आवाज़ को लिखा जा रहा है...',
    gu: 'તમારો અવાજ લખાઈ રહ્યો છે...',
    en: 'Converting your speech to text...',
  },
  titleReady: {
    hi: 'बोलकर या लिखकर बताएं',
    gu: 'બોલીને અથવા લખીને જણાવો',
    en: 'Speak or Type Your Answer',
  },
  hint: {
    hi: 'उदाहरण: "मुझे डेयरी का व्यवसाय शुरू करना है और मेरे पास ₹50,000 हैं।"',
    gu: 'ઉદાહરણ: "મારે ડેરીનો વ્યવસાય શરૂ કરવો છે અને મારી પાસે ₹50,000 છે."',
    en: 'Example: "I want to start a dairy business with ₹50,000."',
  },
  placeholder: {
    hi: 'यहाँ अपनी बात लिखें या सुधारें...',
    gu: 'અહીં તમારી વાત લખો અથવા સુધારો...',
    en: 'Type or edit your recognized text here...',
  },
  retry: {
    hi: 'दोबारा बोलें',
    gu: 'ફરી બોલો',
    en: 'Try Mic Again',
  },
  cloudRecord: {
    hi: 'क्लाउड माइक',
    gu: 'ક્લાઉડ માઈક',
    en: 'Cloud Mic',
  },
  stop: {
    hi: 'रोकें',
    gu: 'રોકો',
    en: 'Stop',
  },
  submit: {
    hi: 'भेजें / उपयोग करें',
    gu: 'મોકલો / ઉપયોગ કરો',
    en: 'Send / Use This',
  },
  close: {
    hi: 'बंद करें',
    gu: 'બંધ કરો',
    en: 'Close',
  },
  insecure: {
    hi: 'माइक के लिए http://localhost:5173 या HTTPS लिंक पर खोलें। अभी आप नीचे लिखकर आगे बढ़ सकते हैं।',
    gu: 'માઈક માટે http://localhost:5173 અથવા HTTPS લિંક પર ખોલો. અત્યારે તમે નીચે લખી શકો છો.',
    en: 'Microphone requires http://localhost:5173 or HTTPS. You can type below.',
  },
  unsupported: {
    hi: 'इस ब्राउज़र में सीधी आवाज़ पहचान उपलब्ध नहीं है। Google Chrome या Edge उपयोग करें (या server/.env में GOOGLE_CLOUD_STT_API_KEY जोड़ें)। अभी नीचे लिखें।',
    gu: 'આ બ્રાઉઝરમાં સીધી વોઈસ ઓળખ ઉપલબ્ધ નથી. Chrome/Edge વાપરો (અથવા server/.env માં GOOGLE_CLOUD_STT_API_KEY ઉમેરો). નીચે લખો.',
    en: 'Browser speech recognition is unavailable here. Use Chrome/Edge (or set GOOGLE_CLOUD_STT_API_KEY in server/.env), or type below.',
  },
  denied: {
    hi: 'माइक्रोफोन की अनुमति बंद है। ब्राउज़र एड्रेस बार में माइक Allow करें, या नीचे लिखें।',
    gu: 'માઈક્રોફોનની પરવાનગી બંધ છે. બ્રાઉઝર એડ્રેસ બારમાં માઈક Allow કરો, અથવા નીચે લખો.',
    en: 'Microphone permission denied. Allow microphone in your browser address bar, or type below.',
  },
  noMic: {
    hi: 'इस डिवाइस में माइक्रोफोन नहीं मिला। कृपया नीचे लिखकर भेजें।',
    gu: 'આ ઉપકરણમાં માઈક્રોફોન મળ્યો નથી. કૃપા કરીને નીચે લખો.',
    en: 'No microphone found on this device. Please type below.',
  },
  network: {
    hi: 'ब्राउज़र वॉइस सेवा अभी उपलब्ध नहीं है। इंटरनेट जांचें या नीचे लिखकर भेजें।',
    gu: 'બ્રાઉઝર વોઈસ સેવા ઉપલબ્ધ નથી. ઇન્ટરનેટ તપાસો અથવા નીચે લખો.',
    en: 'Browser speech service could not connect (internet/Brave/firewall). Please type below.',
  },
  noSpeech: {
    hi: 'आवाज़ सुनाई नहीं दी। कृपया माइक के पास साफ़ बोलें या नीचे लिखें।',
    gu: 'અવાજ સંભળાયો નથી. કૃપા કરીને માઈકની નજીક બોલો અથવા નીચે લખો.',
    en: 'No speech detected. Speak closer to the mic or type below.',
  },
  langUnsupportedBrowser: {
    hi: 'इस ब्राउज़र/डिवाइस पर चुनी भाषा की वॉइस पहचान सीमित है — आप नीचे लिख सकते हैं या Cloud STT कॉन्फ़िगर कर सकते हैं।',
    gu: 'આ બ્રાઉઝર/ડિવાઈસ પર ગુજરાતી વોઈસ ઓળખ મર્યાદિત હોઈ શકે છે — તમે નીચે લખી શકો છો અથવા Cloud STT સેટ કરી શકો છો.',
    en: 'Browser recognition for this language may be limited on this device. You can type below or configure Cloud STT.',
  },
};

export const VoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, setLanguage, systemStatus } = useApp();
  const [isListening, setIsListening] = useState(false);
  const [isCloudRecording, setIsCloudRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [lastSpokenText, setLastSpokenText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceSettings, setVoiceSettings] = useState<GramVoiceSettings>(() => loadVoiceSettings());

  const [modalOpen, setModalOpen] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [manualText, setManualText] = useState('');

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cloudAudioRef = useRef<HTMLAudioElement | null>(null);
  const callbackRef = useRef<((transcript: string) => void) | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speakTimerRef = useRef<number | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speechSessionRef = useRef<number>(0);
  const speakingActiveRef = useRef<boolean>(false);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;

  const speechSupported = Boolean(SpeechRecognitionCtor);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      voicesRef.current = list;
      if (list.length > 0) setAvailableVoices(list);
    };
    loadVoices();
    const t1 = window.setTimeout(loadVoices, 250);
    const t2 = window.setTimeout(loadVoices, 1000);
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [ttsSupported]);

  const updateVoiceSettings = useCallback((partial: Partial<GramVoiceSettings>) => {
    setVoiceSettings((prev) => {
      const next: GramVoiceSettings = {
        rate: partial.rate ?? prev.rate,
        pitch: partial.pitch ?? prev.pitch,
        usePhoneticFallback: partial.usePhoneticFallback ?? prev.usePhoneticFallback,
        preferredVoices: partial.preferredVoices
          ? { ...prev.preferredVoices, ...partial.preferredVoices }
          : prev.preferredVoices,
      };
      saveVoiceSettings(next);
      return next;
    });
  }, []);

  const hasNativeVoiceForLanguage = useCallback(
    (lang: Language) => {
      if (!ttsSupported) return false;
      const voices = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
      return getBestVoice(voices, lang, voiceSettings).native;
    },
    [ttsSupported, voiceSettings]
  );

  const stopSpeaking = useCallback(() => {
    speechSessionRef.current += 1;
    speakingActiveRef.current = false;
    activeUtteranceRef.current = null;
    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (cloudAudioRef.current) {
      cloudAudioRef.current.pause();
      cloudAudioRef.current.currentTime = 0;
      cloudAudioRef.current = null;
    }
    if (ttsSupported) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
    setIsPaused(false);
  }, [ttsSupported]);

  const pauseSpeaking = useCallback(() => {
    if (cloudAudioRef.current && !cloudAudioRef.current.paused) {
      cloudAudioRef.current.pause();
      setIsPaused(true);
      return;
    }
    if (ttsSupported && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [ttsSupported]);

  const resumeSpeaking = useCallback(() => {
    if (cloudAudioRef.current && cloudAudioRef.current.paused) {
      cloudAudioRef.current.play().catch(() => {});
      setIsPaused(false);
      return;
    }
    if (ttsSupported && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [ttsSupported]);

  const speakWithCloudTts = useCallback(
    async (cleaned: string, lang: Language): Promise<boolean> => {
      if (!systemStatus.cloudTtsConfigured) return false;
      try {
        const res = await api.synthesizeSpeech({ text: cleaned, language: lang });
        const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
        cloudAudioRef.current = audio;
        audio.onplay = () => {
          setIsSpeaking(true);
          setIsPaused(false);
        };
        audio.onended = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          cloudAudioRef.current = null;
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          setIsPaused(false);
          cloudAudioRef.current = null;
        };
        await audio.play();
        return true;
      } catch {
        return false;
      }
    },
    [systemStatus.cloudTtsConfigured]
  );

  const speak = useCallback(
    async (rawText: string, langOverride?: Language) => {
      const targetLang = langOverride || language;
      const cleaned = cleanSpeechText(rawText);
      if (!cleaned) return;
      stopSpeaking();
      const mySession = speechSessionRef.current;
      setLastSpokenText(rawText.trim());
      setVoiceError(null);

      // Prefer Cloud TTS when browser lacks native voice for Hindi/Gujarati and Cloud TTS is configured
      const currentVoices =
        ttsSupported && (voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices());
      const nativeExists =
        Array.isArray(currentVoices) && getBestVoice(currentVoices, targetLang, voiceSettings).native;

      if (!nativeExists && systemStatus.cloudTtsConfigured) {
        const ok = await speakWithCloudTts(cleaned, targetLang);
        if (ok) return;
      }

      if (!ttsSupported) {
        if (await speakWithCloudTts(cleaned, targetLang)) return;
        setVoiceError(
          targetLang === 'gu'
            ? 'આ બ્રાઉઝરમાં ઓડિયો વાંચન ઉપલબ્ધ નથી. Chrome અથવા Edge વાપરો.'
            : targetLang === 'en'
            ? 'Audio read-aloud is unavailable in this browser. Please use Chrome or Edge.'
            : 'इस ब्राउज़र में ऑडियो सुनने की सुविधा उपलब्ध नहीं है। कृपया Chrome या Edge उपयोग करें।'
        );
        return;
      }

      const startChunkedPlayback = () => {
        if (speechSessionRef.current !== mySession) return;
        const voices = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
        if (voices.length > 0 && availableVoices.length === 0) {
          voicesRef.current = voices;
          setAvailableVoices(voices);
        }

        const plan = prepareTextForPlayback(cleaned, targetLang, voices, voiceSettings);
        if (!plan.chunks.length) {
          setIsSpeaking(false);
          return;
        }

        // Gentle heads-up if using phonetic fallback instead of silent failure
        if (plan.usedPhonetic) {
          setVoiceError(
            targetLang === 'gu'
              ? 'આ ડિવાઈસમાં સીધો ગુજરાતી અવાજ નથી — સરળ ભારતીય ઉચ્ચારમાં સંભળાવી રહ્યા છીએ.'
              : 'इस डिवाइस में सीधी हिन्दी आवाज़ इंस्टॉल नहीं है — सरल भारतीय उच्चारण में सुनाया जा रहा है।'
          );
        }

        speakingActiveRef.current = true;
        setIsSpeaking(true);
        setIsPaused(false);

        let idx = 0;
        const playNext = () => {
          if (!speakingActiveRef.current || speechSessionRef.current !== mySession || idx >= plan.chunks.length) {
            if (speechSessionRef.current === mySession) {
              speakingActiveRef.current = false;
              activeUtteranceRef.current = null;
              setIsSpeaking(false);
              setIsPaused(false);
            }
            return;
          }
          try {
            const utterance = new SpeechSynthesisUtterance(plan.chunks[idx++]);
            activeUtteranceRef.current = utterance; // Prevent Chrome GC mid-utterance!
            if (plan.voice) utterance.voice = plan.voice;
            utterance.lang = plan.utterLang || LANG_BCP[targetLang];
            utterance.rate = voiceSettings.rate;
            utterance.pitch = voiceSettings.pitch;
            utterance.volume = 1;

            utterance.onstart = () => {
              if (speechSessionRef.current === mySession) {
                setIsSpeaking(true);
                setIsPaused(false);
              }
            };
            utterance.onend = () => {
              if (speechSessionRef.current === mySession) {
                playNext();
              }
            };
            utterance.onerror = (ev) => {
              if (speechSessionRef.current !== mySession) return;
              // On canceled/interrupted from a user stop, just stop cleanly
              if (ev.error === 'canceled' || ev.error === 'interrupted') {
                speakingActiveRef.current = false;
                activeUtteranceRef.current = null;
                setIsSpeaking(false);
                setIsPaused(false);
                return;
              }
              // Otherwise try continuing next chunk before giving up
              if (idx < plan.chunks.length) {
                playNext();
              } else {
                speakingActiveRef.current = false;
                activeUtteranceRef.current = null;
                setIsSpeaking(false);
                setIsPaused(false);
              }
            };

            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
            window.speechSynthesis.speak(utterance);
          } catch {
            speakingActiveRef.current = false;
            activeUtteranceRef.current = null;
            setIsSpeaking(false);
            setIsPaused(false);
          }
        };

        playNext();
      };

      // Small delay lets Chrome finish cancelling any previous utterance before starting a new one
      speakTimerRef.current = window.setTimeout(startChunkedPlayback, 65);
    },
    [availableVoices.length, language, speakWithCloudTts, stopSpeaking, systemStatus.cloudTtsConfigured, ttsSupported, voiceSettings]
  );

  const repeatLast = useCallback(() => {
    if (lastSpokenText) speak(lastSpokenText);
  }, [lastSpokenText, speak]);

  const stopRecognitionOnly = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
  }, []);

  const stopCloudRecordingAndTranscribe = useCallback(
    (targetLang: Language) => {
      const mr = mediaRecorderRef.current;
      if (!mr) return;
      mr.onstop = async () => {
        setIsCloudRecording(false);
        const blob = new Blob(audioChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        mr.stream.getTracks().forEach((t) => t.stop());
        if (blob.size < 200) {
          setModalError(VOICE_TEXT.noSpeech[targetLang]);
          return;
        }
        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const s = String(reader.result || '');
              resolve(s.split(',')[1] || '');
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await api.transcribeAudio({
            audioBase64: base64,
            mimeType: blob.type,
            language: targetLang,
          });
          if (res.transcript) {
            setLiveTranscript(res.transcript);
            setManualText(res.transcript);
            setModalError(null);
          } else {
            setModalError(VOICE_TEXT.noSpeech[targetLang]);
          }
        } catch (err: any) {
          setModalError(err?.message || VOICE_TEXT.network[targetLang]);
        } finally {
          setIsTranscribing(false);
        }
      };
      mr.stop();
    },
    []
  );

  const startCloudRecording = useCallback(
    async (targetLang: Language) => {
      setModalError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunksRef.current = [];
        const mr = new MediaRecorder(stream);
        mediaRecorderRef.current = mr;
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        mr.start();
        setIsCloudRecording(true);
      } catch {
        setModalError(VOICE_TEXT.denied[targetLang]);
      }
    },
    []
  );

  const deliverTranscript = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const cb = callbackRef.current;
      stopRecognitionOnly();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current.stop();
      }
      setIsCloudRecording(false);
      setModalOpen(false);
      setLiveTranscript('');
      setManualText('');
      setModalError(null);
      setVoiceError(null);
      callbackRef.current = null;
      if (cb) cb(clean);
    },
    [stopRecognitionOnly]
  );

  const beginRecognitionSession = useCallback(
    (langOverride?: Language) => {
      const targetLang = langOverride || language;
      stopRecognitionOnly();
      setModalError(null);
      setVoiceError(null);
      setLiveTranscript('');

      if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
        setModalError(VOICE_TEXT.insecure[targetLang]);
        return;
      }

      if (!SpeechRecognitionCtor) {
        setModalError(VOICE_TEXT.unsupported[targetLang]);
        return;
      }

      try {
        const rec = new SpeechRecognitionCtor();
        rec.lang = LANG_CODE[targetLang]; // Explicit en-IN / hi-IN / gu-IN
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        recognitionRef.current = rec;

        rec.onstart = () => {
          setIsListening(true);
          setModalError(null);
        };

        rec.onresult = (event: any) => {
          let interim = '';
          let finalText = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res?.[0]?.transcript || '';
            if (res.isFinal) finalText += piece;
            else interim += piece;
          }
          const combined = (finalText + ' ' + interim).trim();
          if (combined) {
            setLiveTranscript(combined);
            setManualText(combined); // Allow user to review & edit before sending!
          }
        };

        rec.onerror = (event: any) => {
          setIsListening(false);
          const code = event?.error || '';
          if (code === 'aborted') return;

          if (code === 'language-not-supported') {
            setModalError(VOICE_TEXT.langUnsupportedBrowser[targetLang]);
            return;
          }

          let msg = VOICE_TEXT.noSpeech[targetLang];
          if (code === 'not-allowed' || code === 'service-not-allowed') msg = VOICE_TEXT.denied[targetLang];
          else if (code === 'audio-capture') msg = VOICE_TEXT.noMic[targetLang];
          else if (code === 'network') msg = VOICE_TEXT.network[targetLang];
          else if (code === 'no-speech') msg = VOICE_TEXT.noSpeech[targetLang];
          setModalError(msg);
        };

        rec.onend = () => {
          setIsListening(false);
        };

        rec.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
        setModalError(VOICE_TEXT.denied[targetLang]);
      }
    },
    [SpeechRecognitionCtor, language, stopRecognitionOnly]
  );

  const stopListening = useCallback(() => {
    if (isCloudRecording) {
      stopCloudRecordingAndTranscribe(language);
      return;
    }
    stopRecognitionOnly();
  }, [isCloudRecording, language, stopCloudRecordingAndTranscribe, stopRecognitionOnly]);

  const closeModal = useCallback(() => {
    stopRecognitionOnly();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      mediaRecorderRef.current.stop();
    }
    setIsCloudRecording(false);
    setModalOpen(false);
    setModalError(null);
    setLiveTranscript('');
    callbackRef.current = null;
  }, [stopRecognitionOnly]);

  const startListening = useCallback(
    (onResult: (transcript: string) => void) => {
      stopSpeaking();
      callbackRef.current = onResult;
      setManualText('');
      setLiveTranscript('');
      setModalError(null);
      setModalOpen(true);
      beginRecognitionSession(language);
    },
    [beginRecognitionSession, language, stopSpeaking]
  );

  return (
    <VoiceContext.Provider
      value={{
        speechSupported,
        ttsSupported,
        isListening: isListening || isCloudRecording,
        isSpeaking,
        isPaused,
        lastSpokenText,
        voiceError,
        availableVoices,
        voiceSettings,
        updateVoiceSettings,
        hasNativeVoiceForLanguage,
        startListening,
        stopListening,
        speak,
        pauseSpeaking,
        resumeSpeaking,
        stopSpeaking,
        repeatLast,
        clearError: () => setVoiceError(null),
      }}
    >
      {children}

      {/* Accessible Multilingual Voice Input Modal (Review & Edit before Send) */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-cream border-2 border-forest/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all ${
                    isListening || isCloudRecording
                      ? 'bg-red-600 text-white animate-pulse-soft'
                      : 'bg-saffron text-charcoal'
                  }`}
                >
                  {isListening || isCloudRecording ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-charcoal leading-tight">
                    {isTranscribing
                      ? VOICE_TEXT.titleTranscribing[language]
                      : isCloudRecording
                      ? VOICE_TEXT.titleRecordingCloud[language]
                      : isListening
                      ? VOICE_TEXT.titleListening[language]
                      : VOICE_TEXT.titleReady[language]}
                  </h2>
                  <div className="text-xs font-semibold text-forest mt-0.5">
                    {LANG_CODE[language]} {systemStatus.cloudSttConfigured ? '• Cloud STT Ready' : '• Browser Speech'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl p-1.5 text-charcoal-muted hover:bg-forest-tint hover:text-charcoal"
                aria-label={VOICE_TEXT.close[language]}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Full Language Selector inside Voice Modal */}
            <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 border border-forest/15">
              {(
                [
                  { code: 'en', label: 'English' },
                  { code: 'hi', label: 'हिन्दी' },
                  { code: 'gu', label: 'ગુજરાતી' },
                ] as { code: Language; label: string }[]
              ).map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    setLanguage(l.code);
                    beginRecognitionSession(l.code);
                  }}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                    language === l.code ? 'bg-forest text-cream' : 'text-charcoal-muted hover:bg-forest-tint'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Live transcript or example hint */}
            <div className="rounded-2xl bg-white border border-forest/15 p-3.5 min-h-[68px] flex flex-col justify-center">
              {liveTranscript ? (
                <p className="text-base font-bold text-forest leading-snug">{liveTranscript}</p>
              ) : (
                <p className="text-xs sm:text-sm text-charcoal-muted flex items-start gap-2">
                  <Volume2 className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                  <span>{VOICE_TEXT.hint[language]}</span>
                </p>
              )}
            </div>

            {modalError && (
              <div className="rounded-2xl bg-amber-100 border border-saffron p-3 text-xs sm:text-sm font-semibold text-amber-950 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-800 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Review/Edit recognized text or type manually */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualText.trim()) deliverTranscript(manualText);
              }}
              className="space-y-3"
            >
              <input
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder={VOICE_TEXT.placeholder[language]}
                className="input-friendly"
              />
              <div className="flex flex-wrap gap-2">
                {isListening || isCloudRecording ? (
                  <button
                    type="button"
                    onClick={stopListening}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"
                  >
                    <MicOff className="h-4 w-4" />
                    {VOICE_TEXT.stop[language]}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => beginRecognitionSession(language)}
                    className="flex-1 btn-secondary !py-2.5 !px-3 !text-xs sm:!text-sm"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {VOICE_TEXT.retry[language]}
                  </button>
                )}

                {!isListening && !isCloudRecording && systemStatus.cloudSttConfigured && (
                  <button
                    type="button"
                    onClick={() => startCloudRecording(language)}
                    className="btn-secondary !py-2.5 !px-3 !text-xs"
                  >
                    <Cloud className="h-4 w-4" />
                    {VOICE_TEXT.cloudRecord[language]}
                  </button>
                )}

                <button
                  type="submit"
                  disabled={!manualText.trim() || isTranscribing}
                  className="flex-1 btn-primary !py-2.5 !px-3 !text-xs sm:!text-sm"
                >
                  <Send className="h-4 w-4" />
                  {VOICE_TEXT.submit[language]}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </VoiceContext.Provider>
  );
};

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used inside VoiceProvider');
  return ctx;
}
