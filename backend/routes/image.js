const express = require('express');
const multer = require('multer');
const crypto = require('node:crypto');
const {
  calculateVolumetricWeight,
  generateImageVariations,
  buildVariationsZip,
} = require('../services/imageService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// Short-lived in-memory zip cache (15 min TTL) for instant download after preview
const zipCache = new Map();

function pruneZipCache() {
  const now = Date.now();
  for (const [key, entry] of zipCache.entries()) {
    if (entry.expiresAt <= now) {
      zipCache.delete(key);
    }
  }
}

/**
 * POST /api/image/optimize
 * Generates 3 1080x1080 (<200KB) variations, computes volumetric weight,
 * and caches a downloadable .zip bundle.
 */
router.post('/optimize', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        error: 'No image file uploaded. Use multipart field "file".',
      });
    }

    const { lengthCm, widthCm, heightCm } = req.body || {};
    const vol = calculateVolumetricWeight({ lengthCm, widthCm, heightCm });
    const result = await generateImageVariations(req.file.buffer);
    const zipBuffer = await buildVariationsZip(result.variations);

    pruneZipCache();
    const jobId = crypto.randomUUID();
    zipCache.set(jobId, {
      buffer: zipBuffer,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });

    return res.json({
      ok: true,
      data: {
        jobId,
        ...vol,
        subjectBoxRatio: result.subjectBoxRatio,
        recommendedId: result.recommendedId,
        recommendationReason: result.recommendationReason,
        variations: result.variations.map((v) => ({
          id: v.id,
          filename: v.filename,
          label: v.label,
          width: v.width,
          height: v.height,
          sizeBytes: v.sizeBytes,
          sizeKb: v.sizeKb,
          dataUrl: `data:image/jpeg;base64,${v.buffer.toString('base64')}`,
        })),
      },
    });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err.message || 'Image optimization failed.',
    });
  }
});

/**
 * GET /api/image/zip/:jobId
 * Downloads the generated variations .zip bundle.
 */
router.get('/zip/:jobId', (req, res) => {
  pruneZipCache();
  const entry = zipCache.get(req.params.jobId);
  if (!entry) {
    return res.status(404).json({
      ok: false,
      error: 'Zip bundle expired or not found. Please re-optimize the image.',
    });
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="meesho-optimized-images.zip"'
  );
  return res.send(entry.buffer);
});

module.exports = router;
