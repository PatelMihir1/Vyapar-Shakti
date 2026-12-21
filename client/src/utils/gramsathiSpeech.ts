import { Language } from '../types';
import { prepareForSpeech } from './numberToWords';

export interface GramVoiceSettings {
  rate: number;
  pitch: number;
  usePhoneticFallback: boolean;
  preferredVoices: Record<Language, string>;
}

const DEFAULT_SETTINGS: GramVoiceSettings = {
  rate: 0.92,
  pitch: 1.04,
  usePhoneticFallback: true,
  preferredVoices: { en: '', hi: '', gu: '' },
};

const STORAGE_KEY = 'gramsathi_voice_settings';

export const LANG_BCP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
};

const VOICE_PREFS: Record<Language, string[]> = {
  en: ['neerja', 'heera', 'aditi', 'kavya', 'veena', 'google uk english female', 'zira', 'samantha', 'female'],
  hi: ['swara', 'aditi', 'kalpana', 'lekha', 'google हिन्दी', 'google hindi', 'hindi', 'female'],
  gu: ['dhwani', 'google ગુજરાતી', 'google gujarati', 'gujarati', 'female'],
};

const DEV_CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'ज़': 'z', 'क़': 'k', 'ख़': 'kh', 'ग़': 'g',
};
const DEV_VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
};
const DEV_MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', '्': '',
};
const GUJ_CONSONANTS: Record<string, string> = {
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'ng', 'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'ny',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n', 'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
  'પ': 'p', 'ફ': 'ph', 'બ': 'b', 'ભ': 'bh', 'મ': 'm', 'ય': 'y', 'ર': 'r', 'લ': 'l', 'વ': 'v', 'શ': 'sh',
  'ષ': 'sh', 'સ': 's', 'હ': 'h', 'ળ': 'l',
};
const GUJ_VOWELS: Record<string, string> = {
  'અ': 'a', 'આ': 'aa', 'ઇ': 'i', 'ઈ': 'ee', 'ઉ': 'u', 'ઊ': 'oo', 'ઋ': 'ri', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au',
};
const GUJ_MATRAS: Record<string, string> = {
  'ા': 'aa', 'િ': 'i', 'ી': 'ee', 'ુ': 'u', 'ૂ': 'oo', 'ૃ': 'ri', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au', '્': '',
};

export function transliterateIndic(text: string, lang: Language): string {
  const isGu = lang === 'gu';
  const cons = isGu ? GUJ_CONSONANTS : DEV_CONSONANTS;
  const vow = isGu ? GUJ_VOWELS : DEV_VOWELS;
  const mat = isGu ? GUJ_MATRAS : DEV_MATRAS;
  const virama = isGu ? '્' : '्';
  const anusvara = isGu ? ['ં', 'ઁ'] : ['ं', 'ँ'];
  const chars = Array.from(String(text || ''));
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1] || '';
    if (c === '।' || c === '॥') {
      out += '. ';
      continue;
    }
    if (anusvara.includes(c)) {
      out += 'n';
      continue;
    }
    if (c === '़') continue;
    if (vow[c]) {
      out += vow[c];
      continue;
    }
    if (cons[c]) {
      out += cons[c];
      if (mat[next] !== undefined) {
        out += mat[next];
        i++;
      } else if (next === virama) {
        i++;
      } else if (next && !' ,.।?!;:\n'.includes(next)) {
        out += 'a';
      }
      continue;
    }
    if (mat[c] !== undefined) {
      out += mat[c];
      continue;
    }
    out += c;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function loadVoiceSettings(): GramVoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, preferredVoices: { ...DEFAULT_SETTINGS.preferredVoices } };
    const parsed = JSON.parse(raw);
    return {
      rate: typeof parsed.rate === 'number' ? Math.max(0.65, Math.min(1.4, parsed.rate)) : DEFAULT_SETTINGS.rate,
      pitch: typeof parsed.pitch === 'number' ? Math.max(0.75, Math.min(1.35, parsed.pitch)) : DEFAULT_SETTINGS.pitch,
      usePhoneticFallback: parsed.usePhoneticFallback !== false,
      preferredVoices: {
        en: parsed.preferredVoices?.en || '',
        hi: parsed.preferredVoices?.hi || '',
        gu: parsed.preferredVoices?.gu || '',
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, preferredVoices: { ...DEFAULT_SETTINGS.preferredVoices } };
  }
}

export function saveVoiceSettings(settings: GramVoiceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function scoreVoice(v: SpeechSynthesisVoice, lang: Language): number {
  const vl = (v.lang || '').toLowerCase();
  const vn = (v.name || '').toLowerCase();
  let score = 0;

  if (lang === 'en') {
    if (vl.startsWith('en-in')) score += 60;
    else if (vl.startsWith('en-gb')) score += 35;
    else if (vl.startsWith('en')) score += 25;
    else return -1;
  } else if (lang === 'hi') {
    if (vl.startsWith('hi-in')) score += 80;
    else if (vl.startsWith('hi')) score += 65;
    else return -1;
  } else {
    if (vl.startsWith('gu-in')) score += 80;
    else if (vl.startsWith('gu')) score += 65;
    else return -1;
  }

  if (vn.includes('natural') || vn.includes('neural') || vn.includes('online')) score += 18;
  const prefs = VOICE_PREFS[lang] || [];
  for (let i = 0; i < prefs.length; i++) {
    if (vn.includes(prefs[i])) {
      score += 25 - i * 2;
      break;
    }
  }
  if (v.localService) score += 8;
  if (/david|ravi|prabhat|madhur|niranjan|male/.test(vn)) score -= 12;
  return score;
}

export function getBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: Language,
  settings: GramVoiceSettings
): { voice: SpeechSynthesisVoice | null; native: boolean } {
  if (!voices.length) return { voice: null, native: false };

  const userUri = settings.preferredVoices[lang];
  if (userUri) {
    const found = voices.find((v) => v.voiceURI === userUri);
    if (found) return { voice: found, native: true };
  }

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    const s = scoreVoice(v, lang);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  if (best) return { voice: best, native: true };

  // Fallback to Indian English voice so phonetic transliteration works reliably
  let enBest: SpeechSynthesisVoice | null = null;
  let enScore = -1;
  for (const v of voices) {
    const s = scoreVoice(v, 'en');
    if (s > enScore) {
      enScore = s;
      enBest = v;
    }
  }
  return { voice: enBest || voices[0], native: false };
}

export function splitSpeechChunks(text: string, maxLen = 170): string[] {
  const raw = String(text || '').trim();
  if (!raw) return [];
  if (raw.length <= maxLen) return [raw];
  const sentences = raw.split(/(?<=[.?!।])\s+/);
  const chunks: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim();
    } else {
      if (cur) chunks.push(cur);
      if (s.length > maxLen) {
        // Break extra-long sentence on commas or spaces
        let rem = s;
        while (rem.length > maxLen) {
          let cut = rem.lastIndexOf(',', maxLen);
          if (cut < 40) cut = rem.lastIndexOf(' ', maxLen);
          if (cut < 40) cut = maxLen;
          chunks.push(rem.slice(0, cut).trim());
          rem = rem.slice(cut).trim();
        }
        cur = rem;
      } else {
        cur = s;
      }
    }
  }
  if (cur) chunks.push(cur);
  return chunks.filter(Boolean);
}

export function prepareTextForPlayback(
  rawText: string,
  lang: Language,
  voices: SpeechSynthesisVoice[],
  settings: GramVoiceSettings
): {
  chunks: string[];
  voice: SpeechSynthesisVoice | null;
  utterLang: string;
  native: boolean;
  usedPhonetic: boolean;
  prepared: string;
} {
  const prepared = prepareForSpeech(rawText, lang);
  const { voice, native } = getBestVoice(voices, lang, settings);
  let toSpeak = prepared;
  let utterLang = LANG_BCP[lang];
  let usedPhonetic = false;

  if (!native && lang !== 'en' && settings.usePhoneticFallback) {
    toSpeak = transliterateIndic(prepared, lang);
    utterLang = voice?.lang || 'en-IN';
    usedPhonetic = true;
  }

  return {
    chunks: splitSpeechChunks(toSpeak),
    voice,
    utterLang,
    native,
    usedPhonetic,
    prepared,
  };
}
