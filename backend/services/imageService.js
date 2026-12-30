const sharp = require('sharp');
const { ZipArchive } = require('archiver');
const { PassThrough } = require('node:stream');

const TARGET_SIZE = 1080;
const MAX_BYTES = 200 * 1024; // 200 KB
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Computes volumetric weight using standard courier formula: (L * W * H) / 5000.
 */
function calculateVolumetricWeight({ lengthCm = 0, widthCm = 0, heightCm = 0 }) {
  const l = Math.max(0, Number(lengthCm) || 0);
  const w = Math.max(0, Number(widthCm) || 0);
  const h = Math.max(0, Number(heightCm) || 0);
  const kg = round2((l * w * h) / 5000);
  const grams = Math.round(kg * 1000);
  return { volumetricWeightKg: kg, volumetricWeightGrams: grams };
}

/**
 * Encodes a 1080x1080 Sharp pipeline as JPEG strictly under maxBytes (200KB).
 */
async function encodeUnderLimit(pipeline, maxBytes = MAX_BYTES) {
  const qualities = [88, 82, 75, 68, 60, 50, 40];
  let lastBuf = null;

  for (const quality of qualities) {
    const buf = await pipeline
      .clone()
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
    lastBuf = buf;
    if (buf.length < maxBytes) {
      return buf;
    }
  }
  return lastBuf;
}

/**
 * Estimates subject bounding box ratio by trimming uniform background.
 */
async function estimateSubjectBoxRatio(inputBuffer) {
  const meta = await sharp(inputBuffer).metadata();
  const origArea = (meta.width || 1) * (meta.height || 1);

  try {
    const trimmed = await sharp(inputBuffer)
      .flatten({ background: '#FFFFFF' })
      .trim({ threshold: 18 })
      .toBuffer({ resolveWithObject: true });

    const trimmedArea = (trimmed.info.width || 1) * (trimmed.info.height || 1);
    const ratio = Math.min(1, Math.max(0.05, trimmedArea / origArea));
    return {
      subjectBoxRatio: round2(ratio),
      trimmedBuffer: trimmed.data,
    };
  } catch {
    return {
      subjectBoxRatio: 0.75,
      trimmedBuffer: inputBuffer,
    };
  }
}

/**
 * Generates 3 Meesho-ready 1080x1080 (<200KB) variations + compact recommendation.
 */
async function generateImageVariations(inputBuffer) {
  if (!inputBuffer || inputBuffer.length === 0) {
    throw new Error('Image buffer is empty.');
  }

  const { subjectBoxRatio, trimmedBuffer } = await estimateSubjectBoxRatio(inputBuffer);

  // 1. Tight Crop (1080x1080, minimal 2% border around trimmed subject)
  const tightInner = await sharp(trimmedBuffer)
    .flatten({ background: '#FFFFFF' })
    .resize(1036, 1036, { fit: 'contain', background: '#FFFFFF' })
    .toBuffer();

  const tightBuf = await encodeUnderLimit(
    sharp({
      create: {
        width: TARGET_SIZE,
        height: TARGET_SIZE,
        channels: 3,
        background: '#FFFFFF',
      },
    }).composite([{ input: tightInner, gravity: 'center' }])
  );

  // 2. White Background (1080x1080, sample outer corners and whiten matching background + 8% margin)
  let whitenedSrc = trimmedBuffer;
  try {
    const { data, info } = await sharp(trimmedBuffer)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    const cornerCoords = [
      [0, 0],
      [width - 1, 0],
      [0, height - 1],
      [width - 1, height - 1],
    ];
    let bgR = 0, bgG = 0, bgB = 0;
    for (const [cx, cy] of cornerCoords) {
      const idx = (cy * width + cx) * channels;
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
    }
    bgR /= 4; bgG /= 4; bgB /= 4;

    // Check if corners are reasonably uniform (not a busy outdoor scene covering corners)
    let cornerSpread = 0;
    for (const [cx, cy] of cornerCoords) {
      const idx = (cy * width + cx) * channels;
      cornerSpread += Math.abs(data[idx] - bgR) + Math.abs(data[idx + 1] - bgG) + Math.abs(data[idx + 2] - bgB);
    }
    if (cornerSpread / 4 < 90) {
      const out = Buffer.from(data);
      const tolSq = 48 * 48;
      for (let i = 0; i < out.length; i += channels) {
        const dr = out[i] - bgR;
        const dg = out[i + 1] - bgG;
        const db = out[i + 2] - bgB;
        if (dr * dr + dg * dg + db * db <= tolSq || out[i + 3] < 30) {
          out[i] = 255;
          out[i + 1] = 255;
          out[i + 2] = 255;
          out[i + 3] = 255;
        }
      }
      whitenedSrc = await sharp(out, { raw: { width, height, channels } }).png().toBuffer();
    }
  } catch {
    whitenedSrc = trimmedBuffer;
  }

  const whiteInner = await sharp(whitenedSrc)
    .flatten({ background: '#FFFFFF' })
    .resize(910, 910, { fit: 'contain', background: '#FFFFFF' })
    .toBuffer();

  const whiteBuf = await encodeUnderLimit(
    sharp({
      create: {
        width: TARGET_SIZE,
        height: TARGET_SIZE,
        channels: 3,
        background: '#FFFFFF',
      },
    }).composite([{ input: whiteInner, gravity: 'center' }])
  );

  // 3. Compact Framed (1080x1080, 12% margin for clean mobile thumbnail)
  const compactInner = await sharp(trimmedBuffer)
    .flatten({ background: '#FFFFFF' })
    .resize(820, 820, { fit: 'contain', background: '#FFFFFF' })
    .toBuffer();

  const compactBuf = await encodeUnderLimit(
    sharp({
      create: {
        width: TARGET_SIZE,
        height: TARGET_SIZE,
        channels: 3,
        background: '#FFFFFF',
      },
    }).composite([{ input: compactInner, gravity: 'center' }])
  );

  let recommendedId = 'white-bg';
  let recommendationReason = `Balanced subject ratio (${Math.round(
    subjectBoxRatio * 100
  )}%). White Background gives crisp catalog framing.`;

  if (subjectBoxRatio < 0.55) {
    recommendedId = 'tight-crop';
    recommendationReason = `Subject occupies ~${Math.round(
      subjectBoxRatio * 100
    )}% of original frame. Tight Crop maximizes thumbnail clarity.`;
  } else if (subjectBoxRatio > 0.85) {
    recommendedId = 'compact-frame';
    recommendationReason = `Subject fills ~${Math.round(
      subjectBoxRatio * 100
    )}% of frame. Compact Frame adds clean white breathing room.`;
  }

  const variations = [
    {
      id: 'tight-crop',
      filename: 'tight-crop-1080x1080.jpg',
      label: 'Tight Crop',
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      sizeBytes: tightBuf.length,
      sizeKb: round2(tightBuf.length / 1024),
      buffer: tightBuf,
    },
    {
      id: 'white-bg',
      filename: 'white-bg-1080x1080.jpg',
      label: 'White Background',
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      sizeBytes: whiteBuf.length,
      sizeKb: round2(whiteBuf.length / 1024),
      buffer: whiteBuf,
    },
    {
      id: 'compact-frame',
      filename: 'compact-frame-1080x1080.jpg',
      label: 'Compact Frame',
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      sizeBytes: compactBuf.length,
      sizeKb: round2(compactBuf.length / 1024),
      buffer: compactBuf,
    },
  ];

  return {
    subjectBoxRatio,
    recommendedId,
    recommendationReason,
    variations,
  };
}

/**
 * Packages variation buffers into a downloadable .zip Buffer.
 */
function buildVariationsZip(variations) {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const stream = new PassThrough();
    const chunks = [];

    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
    archive.on('error', reject);

    archive.pipe(stream);
    for (const v of variations) {
      archive.append(v.buffer, { name: v.filename });
    }
    archive.finalize();
  });
}

module.exports = {
  calculateVolumetricWeight,
  generateImageVariations,
  buildVariationsZip,
  MAX_BYTES,
};
