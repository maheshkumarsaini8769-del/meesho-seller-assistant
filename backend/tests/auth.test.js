const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../routes/auth');

test('auth password hashing and token signing work securely', () => {
  const hash = hashPassword('seller123');
  assert.equal(verifyPassword('seller123', hash), true);
  assert.equal(verifyPassword('wrongpass', hash), false);

  const token = signToken({ id: 1, email: 'seller@example.com', name: 'Seller', exp: Date.now() + 60000 });
  const decoded = verifyToken(token);
  assert.equal(decoded.email, 'seller@example.com');
  assert.equal(verifyToken(`${token}tampered`), null);
});
