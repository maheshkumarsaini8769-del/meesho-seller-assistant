const express = require('express');
const { calculateProfit } = require('../services/profitEngine');

const router = express.Router();

/**
 * POST /api/profit
 * Computes deterministic profit breakdown from panel figures + seller config.
 */
router.post('/', (req, res) => {
  try {
    const result = calculateProfit(req.body);
    return res.json({
      ok: true,
      data: result,
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Invalid profit calculation input.',
    });
  }
});

module.exports = router;
