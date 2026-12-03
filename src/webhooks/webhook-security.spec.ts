import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { signWebhook, WebhookCryptoService } from './webhook-crypto.service';
import { isPublicIpv4, parseWebhookTarget } from './webhook-target';

describe('Webhook encryption and signing', () => {
  const key = randomBytes(32).toString('base64url');
  const crypto = new WebhookCryptoService(new ConfigService({ WEBHOOK_ENCRYPTION_KEY: key }));
  const endpointId = randomUUID();

  it('encrypts with unique nonces and binds ciphertext to endpoint and field', () => {
    const encrypted = crypto.seal(endpointId, 'url', 'https://example.com/hook');
    expect(encrypted).not.toBe(crypto.seal(endpointId, 'url', 'https://example.com/hook'));
    expect(crypto.open(endpointId, 'url', encrypted, 1)).toBe('https://example.com/hook');
    expect(() => crypto.open(randomUUID(), 'url', encrypted, 1)).toThrow();
    expect(() => crypto.open(endpointId, 'secret', encrypted, 1)).toThrow();
    expect(() => crypto.open(endpointId, 'url', encrypted, 2)).toThrow();
    const parts = encrypted.split('.');
    const tag = Buffer.from(parts[2], 'base64url');
    tag[0] ^= 1;
    parts[2] = tag.toString('base64url');
    expect(() => crypto.open(endpointId, 'url', parts.join('.'), 1)).toThrow();
  });

  it('signs the exact payload and binds delivery ID and timestamp', () => {
    const id = randomUUID();
    const secret = crypto.generateSigningSecret();
    const timestamp = 1790000000;
    const body = Buffer.from('{"event":"Swap"}');
    const expected = 'v1=' + createHmac('sha256', Buffer.from(secret, 'base64url'))
      .update(id + '.' + timestamp + '.').update(body).digest('hex');
    expect(signWebhook(secret, id, timestamp, body)).toBe(expected);
    expect(signWebhook(secret, id, timestamp + 1, body)).not.toBe(expected);
    expect(signWebhook(secret, id, timestamp, Buffer.from('{}'))).not.toBe(expected);
  });
});

describe('Webhook destination policy', () => {
  it.each(['http://example.com', 'https://127.0.0.1/', 'https://[::1]/', 'https://2130706433/',
    'https://localhost/', 'https://example.com:8443/', 'https://user:pass@example.com/',
    'https://example.com/#fragment'])('rejects %s', (url) => {
    expect(() => parseWebhookTarget(url)).toThrow();
  });
  it('accepts a standard HTTPS hostname and query', () => {
    expect(parseWebhookTarget('https://example.com/hooks?key=abc').search).toBe('?key=abc');
  });
  it.each(['127.0.0.1','10.1.2.3','172.16.0.1','192.168.1.1','169.254.169.254','100.64.0.1',
    '0.0.0.0','224.1.2.3','255.255.255.255','198.18.0.1','192.0.2.1','203.0.113.1','::ffff:127.0.0.1'])
    ('rejects nonpublic address %s', (ip) => expect(isPublicIpv4(ip)).toBe(false));
  it('accepts a normal global IPv4 address', () => expect(isPublicIpv4('8.8.8.8')).toBe(true));
});
