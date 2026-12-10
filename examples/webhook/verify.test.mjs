import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyRelaybase } from './verify.mjs';

test('verifies exact bytes and rejects modified data, stale timestamps and invalid signatures', () => {
  const key = randomBytes(32);
  const secret = key.toString('base64url');
  const id = randomUUID();
  const now = 1700000000;
  const body = Buffer.from('{"event":"demo"}');
  const signature = 'v1=' + createHmac('sha256', key).update(id + '.' + now + '.').update(body).digest('hex');
  const headers = { 'x-relaybase-delivery-id': id, 'x-relaybase-timestamp': String(now), 'x-relaybase-signature': signature };
  const input = { headers, body, secret, now };
  assert.equal(verifyRelaybase(input), true);
  assert.equal(verifyRelaybase({...input, body: Buffer.from('{"event": "demo"}')}), false);
  assert.equal(verifyRelaybase({...input, now: now + 301}), false);
  assert.equal(verifyRelaybase({...input, now: now - 301}), false);
  assert.equal(verifyRelaybase({...input, secret: 'invalid'}), false);
  assert.equal(verifyRelaybase({...input, headers: {...headers, 'x-relaybase-signature': 'v1=' + '0'.repeat(64)}}), false);
});
