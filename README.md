# व्यापार शक्ति (Vyapar Shakti)

**Android-First, Multilingual AI-Driven Hyper-Local Business Advisory & Financial Structuring Platform** (P11) for rural and semi-urban Indian entrepreneurs.

Full **English**, **Hindi (हिन्दी)**, and **Gujarati (ગુજરાતી)** support across UI, voice controls, Indian location selection, 5–10 km market analysis, P11 financial structuring, native **PDF reports**, and hosted open-source multilingual AI.

---

## One-Terminal Quick Start

### 1. First-Time Setup
```bash
npm run install:all
```

### 2. Configure Backend Environment (`server/.env`)
Copy `server/.env.example` to `server/.env`:
```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=your-strong-random-secret

# Optional PostgreSQL (falls back to server/.local-data/store.json in dev if unreachable)
DATABASE_URL=postgresql://vyaparshakti:vyaparshakti_dev_password@localhost:5432/vyapar_shakti?schema=public
USE_LOCAL_FALLBACK_IF_NO_DB=true

# Hosted Open-Source Multilingual AI (NO Gemini required!)
AI_PROVIDER=huggingface
AI_MODEL=Qwen/Qwen2.5-7B-Instruct
AI_API_KEY=your_huggingface_token_here
# Optional alternatives: AI_PROVIDER=together | groq | openai-compatible

# Optional Cloud Speech fallback (en-IN, hi-IN, gu-IN)
GOOGLE_CLOUD_STT_API_KEY=
GOOGLE_CLOUD_TTS_API_KEY=

# Optional Official AGMARKNET / data.gov.in Mandi Price API
DATA_GOV_API_KEY=
```

### 3. Start Everything with ONE Command
```bash
npm run dev
```
- **Backend API:** `http://localhost:5000`
- **Frontend App:** `http://localhost:5173` (open in **Google Chrome** or **Microsoft Edge** for voice/GPS support)

Press `Ctrl + C` once to stop both servers cleanly.

---

## Core Systems

1. **Multilingual AI Advisory (`POST /api/ai/chat`, `POST /api/market/strategy`)**
   - **Built-in Vyapar Shakti P11 Smart Assistant** (`p11AdvisorEngine.ts`) — instant offline multilingual intelligence (`en`, `hi`, `gu`) grounded in exact P11 financial math, explainable opportunity scoring, break-even, working capital, investment-reduction tips, nearby village delivery reach, Gujarat reference milk/mandi benchmarks, conversation context memory, and 2 clickable follow-ups after every reply.
   - Optionally connects to a **Hosted OSS LLM** (`Qwen/Qwen2.5-7B-Instruct` via Hugging Face / Together / Groq / OpenAI-compatible) when `AI_API_KEY` is set in `server/.env`.

2. **Independent 12-Category Business Advisory Engine (`POST /api/businesses/discover`)**
   - Covers Dairy, Grocery, Tailoring/Textiles, Food & Snacks, Agriculture, Poultry, Mobile Repair, Small Manufacturing, Retail & Household, Local Services, Transportation & Delivery, and Other Rural businesses.
   - Supports side-by-side comparison of up to 3 ideas with transparent assumptions and verification checklists.

3. **Indian Location Selector & Live GPS (`/api/locations/*`)**
   - All **28 Indian States + 8 Union Territories (36 total)**, districts (all 33 Gujarat districts + talukas), **India Post PIN Code API**, **OpenStreetMap Nominatim** search, and **live GPS reverse geocoding** with confirmation & privacy notice.

4. **5–10 km Hyper-Local Market Intelligence (`POST /api/market/analyze`, `POST /api/market/opportunities`, `POST /api/pricing/analyze`)**
   - `5 | 6 | 7 | 8 | 10 km` radius selector with exact **Haversine straight-line distance**.
   - **Census 2011** density baseline (`district` for 44 major districts, honest `state` average fallback otherwise), manual household override, business-specific **customer segmentation**, explainable **0–100 Opportunity Score** + Top 3 local opportunities.
   - Live **OpenStreetMap Overpass** listings + rich **manual competitor verification** (`USER_VERIFIED` / `UNVERIFIED` / `CLOSED`, products, selling price, delivery) + competitor comparison table.
   - Unit-safe **pricing engine** (optional **AGMARKNET `DATA_GOV_API_KEY`** + user-observed prices → Economy / Standard / Premium + **TAM / SAM / Initial Segment** market size).
   - Standardized 5-label provenance (`VERIFIED_DATA`, `USER_PROVIDED`, `HISTORICAL_DATA`, `MODEL_ESTIMATE`, `UNAVAILABLE_DATA`).

5. **Exact P11 Financial Engine, Integrated Roadmap (`POST /api/financial/roadmap`) & Native EN/HI/GU PDFs**
   - **Micro Finance Scheme:** Project cost up to ₹1.40 lakh, up to 90% funding, max loan **₹1.25 lakh**, **6.5%** p.a., **3 yrs**, **3-mo moratorium**.
   - **Term Loan Scheme:** Project cost ₹1.40L–₹50L, up to 90% funding, max loan **₹45 lakh**, **8%** p.a., **7 yrs**, **6-mo moratorium**.
   - Unified **17-value financial roadmap**, **8 automatic multilingual warnings**, **12-month combined cash-flow & repayment timeline**, **Decision Summary**, SCA/CA guidance, and server-side native **EN / HI / GU PDF export** via headless Edge/Chrome (with PDFKit fallback).

---

## Testing & Production Commands
```bash
npm test          # 26 automated unit tests (finance, P11 guide, locations, demographics, AI guard)
npm run build     # Build server + code-split Android-first client
npm start         # Production build & start
```
