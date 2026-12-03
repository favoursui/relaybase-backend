import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

type SecretField = 'url' | 'secret';

function decodeCanonical(value: string): Buffer {
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.toString('base64url') !== value) throw new Error('Invalid encoded value');
  return decoded;
}

@Injectable()
export class WebhookCryptoService {
  constructor(private readonly config: ConfigService) {}

  private key(version: number): Buffer {
    if (version !== 1) throw new Error('Unsupported webhook key version');
    const key = decodeCanonical(this.config.getOrThrow<string>('WEBHOOK_ENCRYPTION_KEY'));
    if (key.length !== 32) throw new Error('Invalid webhook encryption key');
    return key;
  }

  private aad(endpointId: string, field: SecretField, version: number) {
    return Buffer.from(JSON.stringify(['relaybase', endpointId, field, version]), 'utf8');
  }

  seal(endpointId: string, field: SecretField, plaintext: string, version = 1): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key(version), iv);
    cipher.setAAD(this.aad(endpointId, field, version));
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return [iv, encrypted, cipher.getAuthTag()].map((part) => part.toString('base64url')).join('.');
  }

  open(endpointId: string, field: SecretField, ciphertext: string, version: number): string {
    const parts = ciphertext.split('.');
    if (parts.length !== 3) throw new Error('Invalid webhook ciphertext');
    const [iv, encrypted, tag] = parts.map(decodeCanonical);
    if (iv.length !== 12 || tag.length !== 16) throw new Error('Invalid webhook ciphertext');
    const decipher = createDecipheriv('aes-256-gcm', this.key(version), iv);
    decipher.setAAD(this.aad(endpointId, field, version));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }

  generateSigningSecret(): string {
    return randomBytes(32).toString('base64url');
  }
}

export function signWebhook(secret: string, deliveryId: string, timestamp: number, body: Buffer): string {
  if (!/^[a-f0-9-]{36}$/i.test(deliveryId) || !Number.isSafeInteger(timestamp) || timestamp < 1) throw new Error('Invalid signature metadata');
  const key = decodeCanonical(secret);
  if (key.length !== 32) throw new Error('Invalid signing secret');
  return 'v1=' + createHmac('sha256', key).update(deliveryId + '.' + timestamp + '.', 'utf8').update(body).digest('hex');
}
