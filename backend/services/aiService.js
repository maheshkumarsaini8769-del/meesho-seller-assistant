/**
 * AI Content Helper Service (Gemini / Groq)
 *
 * SAFETY RULE:
 * AI is strictly limited to product copy/keyword suggestions and image attribute hints.
 * AI is NEVER used for shipping, tax, commission, or profit math.
 */

function clampTitle(title) {
  const clean = String(title || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 60) return clean;
  const sliced = clean.slice(0, 60);
  const lastSpace = sliced.lastIndexOf(' ');
  return lastSpace > 35 ? sliced.slice(0, lastSpace).trim() : sliced.trim();
}

function extractJsonObject(text) {
  const raw = String(text || '').trim();
  // Strip optional markdown code fences
  const unfenced = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const start = unfenced.indexOf('{');
  const end = unfenced.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('AI response did not contain valid JSON.');
  }
  return JSON.parse(unfenced.slice(start, end + 1));
}

function normalizeListingPayload(parsed) {
  const title = clampTitle(parsed.title || '');
  const description = String(parsed.description || '').trim();
  let keywords = [];
  if (Array.isArray(parsed.keywords)) {
    keywords = parsed.keywords.map((k) => String(k).trim()).filter(Boolean);
  } else if (typeof parsed.keywords === 'string') {
    keywords = parsed.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
  }

  if (!title || !description) {
    throw new Error('AI returned incomplete listing JSON (missing title or description).');
  }

  return { title, description, keywords };
}

function buildPrompt({ productSummary, category, attributes }) {
  return [
    'You are an e-commerce catalog copywriter for Meesho (India).',
    'Generate SEO-friendly product copy for the following product.',
    `Category: ${category || 'General'}`,
    `Product details: ${productSummary}`,
    attributes ? `Attributes: ${attributes}` : '',
    '',
    'Return ONLY valid JSON matching this exact schema (no markdown, no extra text):',
    '{',
    '  "title": "Concise product title strictly <= 60 characters",',
    '  "description": "Clear 2-3 sentence product description highlighting material, fit/use, and care.",',
    '  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"]',
    '}',
  ]
    .filter(Boolean)
    .join('\n');
}

function getGeminiModels() {
  const candidates = [
    process.env.GEMINI_MODEL,
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite-preview',
  ].filter(Boolean);
  return [...new Set(candidates)];
}

async function requestGemini(apiKey, prompt, { jsonMode = false, inlineParts = [] } = {}) {
  const models = getGeminiModels();
  let lastError = null;
  const parts = [{ text: prompt }, ...inlineParts];

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const generationConfig = jsonMode
      ? { temperature: 0.5, maxOutputTokens: 1024, responseMimeType: 'application/json' }
      : { temperature: 0.4, maxOutputTokens: 1024 };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig,
        }),
        signal: controller.signal,
      });

      const json = await res.json().catch(() => null);
      if (res.ok) {
        const text = (json?.candidates?.[0]?.content?.parts || [])
          .filter((p) => !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();
        if (text) return text;
        lastError = new Error('Gemini returned empty response.');
      } else {
        lastError = new Error(json?.error?.message || `Gemini API HTTP ${res.status}`);
      }
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error('Gemini API request failed.');
}

async function callGemini(apiKey, prompt) {
  const text = await requestGemini(apiKey, prompt, { jsonMode: true });
  return normalizeListingPayload(extractJsonObject(text));
}

async function callGroq(apiKey, prompt) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.5,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You output only valid JSON.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message || `Groq API HTTP ${res.status}`;
    throw new Error(msg);
  }
  const text = json?.choices?.[0]?.message?.content || '';
  return normalizeListingPayload(extractJsonObject(text));
}

/**
 * Generates { title, description, keywords } using Gemini or Groq.
 */
async function generateListingCopy({ provider = 'gemini', apiKey, productSummary, category, attributes }) {
  if (!productSummary || !String(productSummary).trim()) {
    throw new Error('Product summary is required to generate listing copy.');
  }

  const resolvedKey =
    (apiKey && String(apiKey).trim()) ||
    (provider === 'groq' ? process.env.GROQ_API_KEY : process.env.GEMINI_API_KEY) ||
    '';

  if (!resolvedKey) {
    throw new Error(
      `Missing ${provider === 'groq' ? 'Groq' : 'Gemini'} API key. Provide it in Settings or the form.`
    );
  }

  const prompt = buildPrompt({ productSummary, category, attributes });

  if (provider === 'groq') {
    return callGroq(resolvedKey, prompt);
  }
  return callGemini(resolvedKey, prompt);
}

async function callGeminiText(apiKey, prompt) {
  return requestGemini(apiKey, prompt, { jsonMode: false });
}

async function callGroqText(apiKey, prompt) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'You are a concise Meesho seller business analyst. Only cite numbers present in the provided JSON context.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error?.message || `Groq API HTTP ${res.status}`);
  }
  return json?.choices?.[0]?.message?.content || '';
}

function buildDbFallbackAnswer(question, dbContext) {
  const totalOrders = dbContext?.summary?.totalOrders || 0;
  if (totalOrders === 0) {
    return 'Abhi aapke account me koi CSV/Excel order report uploaded nahi hai (0 orders). Pehle **Upload CSV / Excel** button se apni Meesho Orders ya Payments CSV/Excel upload karein, phir main aapke exact numbers se jawab dunga.';
  }

  const q = String(question || '').toLowerCase();
  const s = dbContext.summary || {};
  const lossSkus = dbContext.topLossOrLowestSkus || [];
  const topProfit = dbContext.topProfitableSkus || [];
  const topSelling = dbContext.topSellingByUnitsSkus || [];
  const latest = dbContext.latestDateSales || {};
  const recon = dbContext.reconciliationSummary || {};
  const couriers = dbContext.couriers || [];
  const states = dbContext.states || [];

  const fmtSku = (r) =>
    `**${r.sku}** (${(r.productName || '').slice(0, 40) || 'Product'}): ${r.unitsSold ?? 0} units sold, Profit **₹${r.estimatedProfit ?? 0}** (${r.marginPct ?? 0}%), RTO ${r.rtoPct ?? 0}%, CRR ${r.crrPct ?? 0}%`;

  if (/loss|nuksan|kam|low|worst|ghata|band|pause/.test(q)) {
    const lines = [`### Sabse Kam Profit / Loss-Making SKUs (${totalOrders} Orders)`];
    lossSkus.slice(0, 5).forEach((r) => lines.push(`- ${fmtSku(r)}`));
    return lines.join('\n');
  }

  if (/rto|return|crr|courier|state|cancel/.test(q)) {
    const lines = [
      `### Return & RTO Breakdown (${totalOrders} Orders)`,
      `- Overall **RTO Rate:** ${s.rtoPct ?? 0}% | **Customer Return (CRR):** ${s.crrPct ?? 0}%`,
    ];
    if (couriers.length) {
      lines.push('### Top Couriers');
      couriers.slice(0, 4).forEach((c) =>
        lines.push(`- **${c.courier}**: ${c.totalOrders} orders, RTO ${c.rtoPct ?? 0}%`)
      );
    }
    if (states.length) {
      lines.push('### Top States');
      states.slice(0, 4).forEach((st) =>
        lines.push(`- **${st.state}**: ${st.totalOrders} orders, RTO ${st.rtoPct ?? 0}%`)
      );
    }
    return lines.join('\n');
  }

  if (/settlement|payment|bank|pending|mismatch|payout|paisa|paise|credit/.test(q)) {
    return [
      `### Bank Settlement & Reconciliation (${recon.totalRecords ?? totalOrders} Records)`,
      `- **Expected Payout:** ₹${recon.expectedPayoutTotal ?? 0}`,
      `- **Actual Bank Credit:** ₹${recon.actualBankCreditTotal ?? 0}`,
      `- **Pending Settlement:** ₹${recon.pendingSettlementTotal ?? 0}`,
      `- **Difference / Mismatch:** ₹${recon.differenceTotal ?? 0} (**${recon.mismatchCount ?? 0}** mismatches)`,
    ].join('\n');
  }

  if (/highest|bik|bika|top|best|scale|test|profit|sell|sales|revenue|margin/.test(q)) {
    const lines = [`### Top Selling & Profitable SKUs (${totalOrders} Orders)`];
    if (latest?.latestDate && latest?.topSkus?.length) {
      const t = latest.topSkus[0];
      lines.push(`- **Latest Date (${latest.latestDate}):** ${t.sku} (${t.units} units, ₹${t.revenue})`);
    }
    topSelling.slice(0, 3).forEach((r) => lines.push(`- ${fmtSku(r)}`));
    if (topProfit.length) {
      lines.push('### Highest Profit SKUs');
      topProfit.slice(0, 3).forEach((r) => lines.push(`- ${fmtSku(r)}`));
    }
    return lines.join('\n');
  }

  const lines = [
    `### Business Snapshot (${totalOrders} Orders, ${s.totalSkus ?? 0} SKUs)`,
    `- **Revenue:** ₹${s.totalRevenue ?? 0} | **Est. Profit:** ₹${s.totalProfit ?? 0} (${s.avgMarginPct ?? 0}%)`,
    `- **RTO:** ${s.rtoPct ?? 0}% | **CRR:** ${s.crrPct ?? 0}%`,
    `- **Pending Settlement:** ₹${recon.pendingSettlementTotal ?? 0} (${recon.mismatchCount ?? 0} mismatches)`,
  ];
  if (topSelling[0]) lines.push(`- **Top Selling SKU:** ${fmtSku(topSelling[0])}`);
  if (lossSkus[0]) lines.push(`- **Lowest/Loss SKU:** ${fmtSku(lossSkus[0])}`);
  return lines.join('\n');
}

/**
 * Answers seller business questions grounded strictly in uploaded DB analytics.
 */
async function answerBusinessQuestion({ question, dbContext, provider = 'gemini', apiKey }) {
  if (!question || !String(question).trim()) {
    throw new Error('Question is required.');
  }

  const geminiKey = (provider !== 'groq' && apiKey && String(apiKey).trim()) || process.env.GEMINI_API_KEY || '';
  const groqKey = (provider === 'groq' && apiKey && String(apiKey).trim()) || process.env.GROQ_API_KEY || '';

  const prompt = [
    'You are a practical Meesho Seller Business Analyst.',
    'Answer the seller question clearly in Hinglish using structured bullet points.',
    'Rules:',
    '1. For account numbers (orders, revenue, profit, SKUs, RTO, settlements), cite ONLY the grounded DATABASE CONTEXT below. Never invent numbers.',
    '2. If the user asks a general Meesho strategy/RTO/SEO/ads question (like how to reduce returns or grow orders), give 3-5 actionable Meesho seller tips even if current orders/RTO are 0.',
    '3. If the user asks about their own sales/profit/settlements and totalOrders is 0, clearly tell them to upload their Orders/Payments CSV/Excel first.',
    '',
    'DATABASE CONTEXT (JSON):',
    JSON.stringify(dbContext),
    '',
    `SELLER QUESTION: ${question}`,
  ].join('\n');

  let answer = '';
  if (provider === 'groq' && groqKey) {
    try {
      answer = await callGroqText(groqKey, prompt);
    } catch {
      answer = '';
    }
  } else if (geminiKey) {
    try {
      answer = await callGeminiText(geminiKey, prompt);
    } catch {
      if (groqKey) {
        try {
          answer = await callGroqText(groqKey, prompt);
        } catch {
          answer = '';
        }
      }
    }
  }

  if (!answer || answer.trim().length < 24) {
    answer = buildDbFallbackAnswer(question, dbContext);
  }

  return { answer: answer.trim(), groundedOrders: dbContext?.summary?.totalOrders || 0 };
}

/**
 * Identifies product name, Meesho category, and search query from an uploaded product image.
 * Never used for money math.
 */
async function identifyProductFromImage({ buffer, mimeType = 'image/jpeg', hint = '', apiKey } = {}) {
  const cleanHint = String(hint || '').trim();
  const resolvedKey = (apiKey && String(apiKey).trim()) || process.env.GEMINI_API_KEY || '';

  const fallback = () => ({
    productName: cleanHint || 'Women Kurti',
    category: cleanHint || 'Women Kurtis',
    searchQuery: cleanHint || 'Women Kurtis',
    keyAttributes: [],
    source: cleanHint ? 'user-hint' : 'default-fallback',
  });

  if (!resolvedKey || !buffer) {
    return fallback();
  }

  const prompt = [
    'Identify this ecommerce product image for Meesho India.',
    cleanHint ? `Seller hint: ${cleanHint}` : '',
    'Return ONLY valid JSON with these keys:',
    '- "productName": short product name (3 to 6 words)',
    '- "category": best matching Meesho category (e.g. "Women Kurtis", "Sarees", "Home & Kitchen", "Men T-Shirts", "Jewellery", "Footwear", "Electronics")',
    '- "searchQuery": concise 2-4 word Meesho search keyword to find identical/similar products',
    '- "keyAttributes": array of 2-4 short tags (color, fabric/material, style)',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const raw = await requestGemini(resolvedKey, prompt, {
      jsonMode: true,
      inlineParts: [
        {
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: buffer.toString('base64'),
          },
        },
      ],
    });
    const parsed = extractJsonObject(raw);
    return {
      productName: String(parsed?.productName || cleanHint || 'Product').trim(),
      category: String(parsed?.category || cleanHint || 'Women Kurtis').trim(),
      searchQuery: String(parsed?.searchQuery || parsed?.productName || cleanHint || 'Women Kurtis').trim(),
      keyAttributes: Array.isArray(parsed?.keyAttributes) ? parsed.keyAttributes.slice(0, 5) : [],
      source: 'gemini-vision',
    };
  } catch {
    return fallback();
  }
}

module.exports = {
  generateListingCopy,
  answerBusinessQuestion,
  identifyProductFromImage,
  clampTitle,
  extractJsonObject,
  normalizeListingPayload,
};
