import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyRelaybase({ headers, body, secret, now = Math.floor(Date.now() / 1000), tolerance = 300 }) {
  const id = headers['x-relaybase-delivery-id'];
  const timestamp = headers['x-relaybase-timestamp'];
  const signature = headers['x-relaybase-signature'];
  if (typeof id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
      || typeof timestamp !== 'string' || !/^[1-9][0-9]{0,15}$/.test(timestamp)
      || typeof signature !== 'string' || !/^v1=[a-f0-9]{64}$/.test(signature)
      || typeof secret !== 'string' || !Buffer.isBuffer(body)) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(now - seconds) > tolerance) return false;
  const key = Buffer.from(secret, 'base64url');
  if (key.length !== 32 || key.toString('base64url') !== secret) return false;
  const expected = createHmac('sha256', key).update(id + '.' + timestamp + '.').update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(3), 'hex'));
}
