const test = require('node:test');
const assert = require('node:assert/strict');
const { getDb } = require('../db');
const app = require('../server');

test('Sync session creation, 6-digit pairing, and state sync work end-to-end', async () => {
  // Ensure DB initialized
  getDb();

  const server = app.listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Create session
    const createRes = await fetch(`${base}/api/sync/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: { gstPct: 18, rtoPct: 12 } }),
    });
    const createJson = await createRes.json();
    assert.equal(createJson.ok, true);
    assert.match(createJson.data.pairingCode, /^\d{6}$/);
    const { sessionToken, pairingCode } = createJson.data;

    // 2. Pair second device using 6-digit code
    const pairRes = await fetch(`${base}/api/sync/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairingCode }),
    });
    const pairJson = await pairRes.json();
    assert.equal(pairJson.ok, true);
    assert.equal(pairJson.data.sessionToken, sessionToken);
    assert.equal(pairJson.data.settings.gstPct, 18);

    // 3. Update state from device 2
    const putRes = await fetch(`${base}/api/sync/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-sync-token': sessionToken,
      },
      body: JSON.stringify({ settings: { gstPct: 18, rtoPct: 9 } }),
    });
    const putJson = await putRes.json();
    assert.equal(putJson.ok, true);
    assert.equal(putJson.data.settings.rtoPct, 9);
  } finally {
    server.close();
  }
});
