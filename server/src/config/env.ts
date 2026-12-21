import dotenv from 'dotenv';
dotenv.config();

export type AiProviderType = 'huggingface' | 'together' | 'groq' | 'openai-compatible';

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'vyapar-shakti-dev-jwt-secret-change-in-prod-2026',
  databaseUrl: process.env.DATABASE_URL || '',
  useLocalFallbackIfNoDb: process.env.USE_LOCAL_FALLBACK_IF_NO_DB !== 'false',

  // Hosted Open-Source Multilingual AI (NO Gemini required, NO frontend key exposure)
  aiProvider: ((process.env.AI_PROVIDER || 'huggingface').trim().toLowerCase() as AiProviderType),
  aiModel: (process.env.AI_MODEL || 'Qwen/Qwen2.5-7B-Instruct').trim(),
  aiApiKey: (process.env.AI_API_KEY || process.env.HF_TOKEN || '').trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || '').trim(),

  // Optional Cloud Speech fallback (en-IN, hi-IN, gu-IN)
  googleCloudSttApiKey: (process.env.GOOGLE_CLOUD_STT_API_KEY || '').trim(),
  googleCloudTtsApiKey: (process.env.GOOGLE_CLOUD_TTS_API_KEY || '').trim(),

  // Optional AGMARKNET / data.gov.in Mandi Price API key (no scraping; graceful fallback if unset)
  dataGovApiKey: (process.env.DATA_GOV_API_KEY || '').trim(),

  // Mapping & Location APIs (free public, no API key required)
  overpassApiUrl: (process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter').trim(),
  nominatimApiUrl: (process.env.NOMINATIM_API_URL || 'https://nominatim.openstreetmap.org').trim(),
  indiaPostApiUrl: (process.env.INDIA_POST_API_URL || 'https://api.postalpincode.in').trim(),
  enableLiveOverpass: process.env.ENABLE_LIVE_OVERPASS !== 'false',
};
