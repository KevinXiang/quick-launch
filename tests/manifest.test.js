const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const manifestPath = path.join(__dirname, '..', 'manifest.json');
const EXPECTED_EXTENSION_ID = 'nhaofeebdfbaaaojmhjofinddaajjdhc';

test('manifest.json contains a valid 2048-bit single-line Base64 RSA public key for the fixed Extension ID', () => {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(typeof manifest.key, 'string', 'manifest.key must be a string');
  assert.ok(manifest.key.length > 0, 'manifest.key must be non-empty');
  assert.ok(!/[\r\n\s]/.test(manifest.key), 'manifest.key must not contain whitespace or newlines');
  assert.ok(!manifest.key.includes('BEGIN PUBLIC KEY'), 'manifest.key must not include PEM headers');

  const der = Buffer.from(manifest.key, 'base64');
  assert.equal(der.toString('base64'), manifest.key, 'manifest.key must be canonical Base64');

  const publicKey = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
  assert.equal(publicKey.asymmetricKeyType, 'rsa', 'manifest.key must be an RSA public key');
  assert.equal(
    publicKey.asymmetricKeyDetails.modulusLength,
    2048,
    'manifest.key must be a 2048-bit RSA key'
  );

  // Chrome derives Extension ID from the first 16 bytes of SHA-256(DER public key) mapped to a-p
  const hash = crypto.createHash('sha256').update(der).digest();
  const extensionId = Array.from(hash.subarray(0, 16))
    .map((b) => String.fromCharCode(97 + (b >> 4)) + String.fromCharCode(97 + (b & 0x0f)))
    .join('');

  assert.equal(extensionId, EXPECTED_EXTENSION_ID);
});
