const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {
  calculateVolumetricWeight,
  generateImageVariations,
  buildVariationsZip,
  MAX_BYTES,
} = require('../services/imageService');

test('calculateVolumetricWeight computes (L*W*H)/5000 correctly', () => {
  const res = calculateVolumetricWeight({ lengthCm: 25, widthCm: 20, heightCm: 10 });
  // (25 * 20 * 10) / 5000 = 1.00 kg = 1000g
  assert.equal(res.volumetricWeightKg, 1);
  assert.equal(res.volumetricWeightGrams, 1000);
});

test('generateImageVariations produces 3 1080x1080 variations each <200KB and valid zip', async () => {
  // Create a synthetic 1200x900 PNG test image
  const samplePng = await sharp({
    create: {
      width: 1200,
      height: 900,
      channels: 3,
      background: { r: 245, g: 245, b: 245 },
    },
  })
    .composite([
      {
        input: await sharp({
          create: {
            width: 500,
            height: 500,
            channels: 3,
            background: { r: 79, g: 70, b: 229 },
          },
        })
          .png()
          .toBuffer(),
        gravity: 'center',
      },
    ])
    .png()
    .toBuffer();

  const result = await generateImageVariations(samplePng);
  assert.equal(result.variations.length, 3);
  assert.ok(['tight-crop', 'white-bg', 'compact-frame'].includes(result.recommendedId));

  for (const v of result.variations) {
    assert.equal(v.width, 1080);
    assert.equal(v.height, 1080);
    assert.ok(v.sizeBytes > 0 && v.sizeBytes < MAX_BYTES, `${v.id} size ${v.sizeBytes} >= 200KB`);
  }

  const zipBuf = await buildVariationsZip(result.variations);
  assert.ok(zipBuf.length > 0);
  // ZIP magic header PK\x03\x04
  assert.equal(zipBuf[0], 0x50);
  assert.equal(zipBuf[1], 0x4b);
});
