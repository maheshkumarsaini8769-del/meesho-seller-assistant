require('dotenv').config();
const express = require('express');
const cors = require('cors');
const profitRouter = require('./routes/profit');
const csvRouter = require('./routes/csv');
const aiRouter = require('./routes/ai');
const listingRouter = require('./routes/listing');
const imageRouter = require('./routes/image');
const topsellerRouter = require('./routes/topseller');
const syncRouter = require('./routes/sync');
const authRouter = require('./routes/auth');
const reconcileRouter = require('./routes/reconcile');
const toolsRouter = require('./routes/tools');

const app = express();
const PORT = Number(process.env.PORT) || 8787;
const API_KEY = process.env.API_KEY ? process.env.API_KEY.trim() : '';

// Allow Chrome extension (chrome-extension://*), Vercel deployments, and configured dashboard origins
const configuredOrigins = (
  process.env.CORS_ORIGINS ||
  'http://localhost:5173,http://localhost:3000,https://dashboard-phi-ten-70.vercel.app'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (origin.startsWith('chrome-extension://')) return callback(null, true);
      if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return callback(null, true);
      if (configuredOrigins.includes('*') || configuredOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);

app.use(express.json({ limit: '10mb' }));

// Optional single-user API key guard for MVP
app.use('/api', (req, res, next) => {
  if (!API_KEY) return next();
  const provided = req.header('x-api-key');
  if (provided !== API_KEY) {
    return res.status(401).json({
      ok: false,
      error: 'Unauthorized: invalid or missing x-api-key header.',
    });
  }
  return next();
});

app.get('/health', (req, res) => {
  const { isConnected, isEnabled } = require('./services/mongoStore');
  res.json({
    ok: true,
    service: 'meesho-assistant-backend',
    mongoEnabled: isEnabled(),
    mongoConnected: isConnected(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/profit', profitRouter);
app.use('/api/csv', csvRouter);
app.use('/api/ai', aiRouter);
app.use('/api/listing', listingRouter);
app.use('/api/image', imageRouter);
app.use('/api/top-sellers', topsellerRouter);
app.use('/api/sync', syncRouter);
app.use('/api/reconcile', reconcileRouter);
app.use('/api/tools', toolsRouter);

// Global error handler
app.use((err, req, res, _next) => {
  const status = err.status || 500;
  res.status(status).json({
    ok: false,
    error: err.message || 'Internal server error',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`[meesho-assistant-backend] listening on http://localhost:${PORT}`);
    const { getDb } = require('./db');
    const { hydrateSqliteFromMongo, isEnabled } = require('./services/mongoStore');
    if (isEnabled()) {
      hydrateSqliteFromMongo(getDb()).catch((err) => {
        console.error('[mongo] Startup hydrate error:', err.message);
      });
    }
  });
}

module.exports = app;
