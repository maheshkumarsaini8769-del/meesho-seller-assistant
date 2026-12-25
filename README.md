# Meesho Seller Assistant

A read-only, rule-based seller toolkit for Meesho consisting of:
1. **Chrome Extension (MV3)** (`extension/`): Strictly read-only DOM analyst + Shadow DOM profit overlay on `supplier.meesho.com/*`.
2. **Backend API** (`backend/`): Deterministic rule-based profit engine, SQLite CSV P&L ingestion, Bulk Excel generator, Sharp image optimizer, AI copy proxy, and 24h-cached competitor insights.
3. **Web Dashboard** (`dashboard/`): React + Vite + Tailwind UI for Profit Calculator, Products/P&L, Listing Builder, Image Optimizer, Top Sellers (Inferred), and Settings.

> **Compliance Disclaimer:** Meesho Terms of Service (ToS) compliance is the operator's responsibility. The extension is strictly read-only and never modifies forms, clicks submit buttons, or calls Meesho write/authenticated APIs.

---

## Quick Start

### 1. Start the Backend API
```bash
cd backend
cp .env.example .env
npm install
npm test
npm start
```
The backend listens on `http://localhost:8787`.

### 2. Start the Web Dashboard
```bash
cd dashboard
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Load the Chrome Extension (MV3)
1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select `extension/`.
3. Click the extension icon to configure **Costs**, **Fees**, and **Backend URL** (`http://localhost:8787`).
4. Open `https://supplier.meesho.com/*` — the dark **Profit** overlay renders in the bottom-right corner.

---

## Environment Variables (`backend/.env`)
| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8787` | Port for the Express backend |
| `API_KEY` | *(empty)* | Optional `x-api-key` required on `/api/*` requests |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Allowed dashboard origins |
| `GEMINI_API_KEY` | *(empty)* | Optional server-side Gemini key (M3) |
| `GROQ_API_KEY` | *(empty)* | Optional server-side Groq key (M3) |
| `SCRAPER_PROVIDER` | `apify` | `apify`, `decodo`, or `brightdata` (M5) |
| `SCRAPER_API_KEY` | *(empty)* | Third-party scraper key (M5) |
| `APIFY_ACTOR_ID` | `apify~web-scraper` | Apify actor ID (M5) |
| `BRIGHTDATA_ZONE` | `web_unlocker1` | BrightData zone name (M5) |

---

## Documentation
- [Selector Tuning Guide](docs/selector-tuning.md)
- [Safety & Compliance](docs/compliance.md)
- [Sample Bulk Catalogue Template](templates/meesho-bulk-catalogue-sample.xlsx)
