# Safety & Compliance Policy

**Compliance Note:** Meesho ToS compliance is the operator's responsibility.

## Non-Negotiable Architecture Rules
1. **Extension is strictly read-only:** `extension/content.js` only reads `.value`, `.textContent`, and attributes. It never mutates inputs, clicks buttons, dispatches synthetic write events, uploads files, or calls Meesho authenticated/write APIs.
2. **No scraping in the extension:** All external/competitor data fetching (M5) runs exclusively on the backend with a minimum 24-hour cache and rate limiting.
3. **Deterministic money math:** All shipping, tax, RTO, and profit calculations are performed by the deterministic rule engine in `backend/services/profitEngine.js`. AI is never used for financial math.
4. **No official ranking claims:** Competitor/top-seller rankings (M5) are inferred from public signals and must always be labeled **Inferred / Estimated**.
