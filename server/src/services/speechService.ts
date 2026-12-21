import { env } from '../config/env.js';
import { Language } from '../types/domain.js';
import { prepareForSpeech } from './gramsathi/numberToWords.js';

const LANG_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
};

const TTS_VOICE_MAP: Record<Language, { languageCode: string; name: string }> = {
  en: { languageCode: 'en-IN', name: 'en-IN-Standard-A' },
  hi: { languageCode: 'hi-IN', name: 'hi-IN-Standard-A' },
  gu: { languageCode: 'gu-IN', name: 'gu-IN-Standard-A' },
};

export function getSpeechStatus() {
  return {
    cloudSttConfigured: Boolean(env.googleCloudSttApiKey),
    cloudTtsConfigured: Boolean(env.googleCloudTtsApiKey),
    sttProvider: env.googleCloudSttApiKey ? 'google-cloud-stt' : 'browser-only',
    ttsProvider: env.googleCloudTtsApiKey ? 'google-cloud-tts' : 'browser-only',
    supportedLanguages: ['en-IN', 'hi-IN', 'gu-IN'],
  };
}

export class SpeechServiceError extends Error {
  status: number;
  code: 'STT_NOT_CONFIGURED' | 'TTS_NOT_CONFIGURED' | 'SPEECH_PROVIDER_ERROR';

  constructor(status: number, code: SpeechServiceError['code'], message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function stripFormattingForSpeech(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Reusable Cloud Speech-to-Text provider (Google Cloud Speech-to-Text v1 REST).
 * Supports en-IN, hi-IN, gu-IN when GOOGLE_CLOUD_STT_API_KEY is configured on the backend.
 */
export async function transcribeAudioBase64(input: {
  audioBase64: string;
  mimeType?: string;
  language: Language;
}): Promise<{ transcript: string; languageCode: string; provider: 'google-cloud-stt' }> {
  if (!env.googleCloudSttApiKey) {
    const msg =
      input.language === 'hi'
        ? 'क्लाउड स्पीच-टू-टेक्स्ट अभी सेटअप नहीं है। server/.env में GOOGLE_CLOUD_STT_API_KEY जोड़ें, या Chrome/Edge में ब्राउज़र माइक का उपयोग करें।'
        : input.language === 'gu'
        ? 'ક્લાઉડ સ્પીચ-ટુ-ટેક્સ્ટ હજી સેટઅપ નથી. server/.env માં GOOGLE_CLOUD_STT_API_KEY ઉમેરો, અથવા Chrome/Edge બ્રાઉઝર માઈક વાપરો.'
        : 'Cloud Speech-to-Text is not configured. Set GOOGLE_CLOUD_STT_API_KEY in server/.env or use browser mic in Chrome/Edge.';
    throw new SpeechServiceError(503, 'STT_NOT_CONFIGURED', msg);
  }

  const languageCode = LANG_MAP[input.language] || 'hi-IN';
  const encoding =
    input.mimeType?.includes('ogg')
      ? 'OGG_OPUS'
      : input.mimeType?.includes('flac')
      ? 'FLAC'
      : input.mimeType?.includes('wav')
      ? 'LINEAR16'
      : 'WEBM_OPUS';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(env.googleCloudSttApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding,
            languageCode,
            alternativeLanguageCodes: ['en-IN', 'hi-IN', 'gu-IN'].filter((c) => c !== languageCode),
            enableAutomaticPunctuation: true,
          },
          audio: {
            content: input.audioBase64,
          },
        }),
        signal: controller.signal,
      }
    );

    if (!resp.ok) {
      throw new SpeechServiceError(502, 'SPEECH_PROVIDER_ERROR', `Cloud STT failed (${resp.status}).`);
    }

    const data = (await resp.json()) as {
      results?: Array<{ alternatives?: Array<{ transcript?: string }> }>;
    };
    const transcript = (data.results || [])
      .map((r) => r.alternatives?.[0]?.transcript || '')
      .join(' ')
      .trim();

    return { transcript, languageCode, provider: 'google-cloud-stt' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reusable Cloud Text-to-Speech provider (Google Cloud Text-to-Speech v1 REST).
 * Supports en-IN, hi-IN, gu-IN voices when GOOGLE_CLOUD_TTS_API_KEY is configured on the backend.
 */
export async function synthesizeSpeechMp3(input: {
  text: string;
  language: Language;
}): Promise<{ audioBase64: string; mimeType: string; languageCode: string; provider: 'google-cloud-tts' }> {
  if (!env.googleCloudTtsApiKey) {
    const msg =
      input.language === 'hi'
        ? 'क्लाउड आवाज़ सेवा (TTS) अभी सेटअप नहीं है। server/.env में GOOGLE_CLOUD_TTS_API_KEY जोड़ें।'
        : input.language === 'gu'
        ? 'ક્લાઉડ અવાજ સેવા (TTS) હજી સેટઅપ નથી. server/.env માં GOOGLE_CLOUD_TTS_API_KEY ઉમેરો.'
        : 'Cloud Text-to-Speech is not configured. Set GOOGLE_CLOUD_TTS_API_KEY in server/.env.';
    throw new SpeechServiceError(503, 'TTS_NOT_CONFIGURED', msg);
  }

  const voice = TTS_VOICE_MAP[input.language] || TTS_VOICE_MAP.hi;
  const cleaned = prepareForSpeech(stripFormattingForSpeech(input.text), input.language).slice(0, 4500);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(env.googleCloudTtsApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text: cleaned },
          voice,
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: 0.94,
          },
        }),
        signal: controller.signal,
      }
    );

    if (!resp.ok) {
      throw new SpeechServiceError(502, 'SPEECH_PROVIDER_ERROR', `Cloud TTS failed (${resp.status}).`);
    }

    const data = (await resp.json()) as { audioContent?: string };
    if (!data.audioContent) {
      throw new SpeechServiceError(502, 'SPEECH_PROVIDER_ERROR', 'Cloud TTS returned empty audio.');
    }

    return {
      audioBase64: data.audioContent,
      mimeType: 'audio/mpeg',
      languageCode: voice.languageCode,
      provider: 'google-cloud-tts',
    };
  } finally {
    clearTimeout(timer);
  }
}
