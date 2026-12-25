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

async function callGemini(apiKey, prompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.5,
        responseMimeType: 'application/json',
      },
    }),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message || `Gemini API HTTP ${res.status}`;
    throw new Error(msg);
  }
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4 },
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error?.message || `Gemini API HTTP ${res.status}`);
  }
  return json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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

/**
 * Answers seller business questions grounded strictly in uploaded DB analytics.
 */
async function answerBusinessQuestion({ question, dbContext, provider = 'gemini', apiKey }) {
  if (!question || !String(question).trim()) {
    throw new Error('Question is required.');
  }

  const resolvedKey =
    (apiKey && String(apiKey).trim()) ||
    (provider === 'groq' ? process.env.GROQ_API_KEY : process.env.GEMINI_API_KEY) ||
    '';

  if (!resolvedKey) {
    throw new Error(`Missing ${provider === 'groq' ? 'Groq' : 'Gemini'} API key in backend .env.`);
  }

  const prompt = [
    'You are a Meesho Seller Business Analyst.',
    'Answer the seller question concisely using ONLY the grounded database metrics below.',
    'If the database has 0 orders, tell the seller to upload an Orders/Payments CSV/Excel in P&L first. Never invent numbers.',
    '',
    'DATABASE CONTEXT (JSON):',
    JSON.stringify(dbContext),
    '',
    `SELLER QUESTION: ${question}`,
  ].join('\n');

  const answer =
    provider === 'groq'
      ? await callGroqText(resolvedKey, prompt)
      : await callGeminiText(resolvedKey, prompt);

  return { answer: answer.trim(), groundedOrders: dbContext?.summary?.totalOrders || 0 };
}

module.exports = {
  generateListingCopy,
  answerBusinessQuestion,
  clampTitle,
  extractJsonObject,
  normalizeListingPayload,
};
