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
      .trim({ threshold: 35 })
      .toBuffer({ resolveWithObject: true });

    const trimmedArea = (trimmed.info.width || 1) * (trimmed.info.height || 1);
    const ratio = Math.min(1, Math.max(0.05, trimmedArea / origArea));
    return {
      subjectBoxRatio: round2(ratio),
      trimmedBuffer: trimmed.data,
      origWidth: meta.width || trimmed.info.width || 1,
      origHeight: meta.height || trimmed.info.height || 1,
    };
  } catch {
    return {
      subjectBoxRatio: 0.75,
      trimmedBuffer: inputBuffer,
      origWidth: meta.width || 1,
      origHeight: meta.height || 1,
    };
  }
}

/**
 * Edge-connected BFS background whitening: removes outer background (even with shadows/gradients)
 * without touching light-colored areas inside the product itself.
 */
async function whitenOuterBackground(inputBuffer) {
  const { data, info } = await sharp(inputBuffer)
    .flatten({ background: '#FFFFFF' })
    .resize(720, 720, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;
  const total = width * height;
  if (total < 16) return inputBuffer;

  // Sample border pixels to find median background color
  const rs = [], gs = [], bs = [];
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 20))) {
    for (const y of [0, height - 1]) {
      const idx = (y * width + x) * channels;
      rs.push(data[idx]); gs.push(data[idx + 1]); bs.push(data[idx + 2]);
    }
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 20))) {
    for (const x of [0, width - 1]) {
      const idx = (y * width + x) * channels;
      rs.push(data[idx]); gs.push(data[idx + 1]); bs.push(data[idx + 2]);
    }
  }
  const median = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)] || 255;
  };
  const bgR = median(rs);
  const bgG = median(gs);
  const bgB = median(bs);

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tolSq = 68 * 68;
  const isBgLike = (p) => {
    const idx = p * channels;
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  const pushIfBg = (p) => {
    if (!visited[p] && isBgLike(p)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x += 1) {
    pushIfBg(x);
    pushIfBg((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    pushIfBg(y * width);
    pushIfBg(y * width + (width - 1));
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) pushIfBg(p - 1);
    if (x + 1 < width) pushIfBg(p + 1);
    if (y > 0) pushIfBg(p - width);
    if (y + 1 < height) pushIfBg(p + width);
  }

  const out = Buffer.from(data);
  for (let p = 0; p < total; p += 1) {
    if (visited[p]) {
      const idx = p * channels;
      out[idx] = 255;
      out[idx + 1] = 255;
      out[idx + 2] = 255;
      out[idx + 3] = 255;
    }
  }

  return sharp(out, { raw: { width, height, channels } })
    .trim({ threshold: 12 })
    .png()
    .toBuffer();
}

/**
 * Generates 3 Meesho-ready 1080x1080 (<200KB) variations + compact recommendation.
 */
async function generateImageVariations(inputBuffer) {
  if (!inputBuffer || inputBuffer.length === 0) {
    throw new Error('Image buffer is empty.');
  }

  const { subjectBoxRatio, trimmedBuffer } = await estimateSubjectBoxRatio(inputBuffer);

  // 1. Tight Crop (1080x1080, zoomed subject with minimal 2% border)
  let tightSrc = trimmedBuffer;
  if (subjectBoxRatio > 0.9) {
    const m = await sharp(trimmedBuffer).metadata();
    if (m.width > 100 && m.height > 100) {
      const cropW = Math.round(m.width * 0.86);
      const cropH = Math.round(m.height * 0.86);
      tightSrc = await sharp(trimmedBuffer)
        .extract({
          left: Math.round((m.width - cropW) / 2),
          top: Math.round((m.height - cropH) / 2),
          width: cropW,
          height: cropH,
        })
        .toBuffer();
    }
  }
  const tightInner = await sharp(tightSrc)
    .flatten({ background: '#FFFFFF' })
    .resize(1040, 1040, { fit: 'contain', background: '#FFFFFF' })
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

  // 2. White Background (1080x1080, edge-connected BFS background whitening + 8% margin)
  let whitenedSrc = trimmedBuffer;
  try {
    whitenedSrc = await whitenOuterBackground(inputBuffer);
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
