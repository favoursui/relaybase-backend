import { Injectable } from '@nestjs/common';
import { Resolver } from 'node:dns/promises';
import { request } from 'node:https';
import { isPublicIpv4, parseWebhookTarget } from './webhook-target';
import { signWebhook } from './webhook-crypto.service';

@Injectable()
export class WebhookTransportService {
  async send(url: string, secret: string, deliveryId: string, body: Buffer): Promise<number> {
    const target = parseWebhookTarget(url);
    if (body.length > 512 * 1024) throw new Error('Webhook payload too large');
    const resolver = new Resolver({ timeout: 2000, tries: 2 });
    const addresses = await resolver.resolve4(target.hostname);
    if (!addresses.length || addresses.some((address) => !isPublicIpv4(address))) {
      throw new Error('Webhook destination does not resolve exclusively to public IPv4 addresses');
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signWebhook(secret, deliveryId, timestamp, body);
    // Pin the connection to the checked IP while preserving the original TLS server name.
    // Node HTTPS does not follow redirects; each attempt resolves DNS again.
    return new Promise<number>((resolve, reject) => {
      const req = request({
        hostname: addresses[0], port: 443, family: 4,
        servername: target.hostname, rejectUnauthorized: true,
        path: target.pathname + target.search, method: 'POST', agent: false,
        signal: AbortSignal.timeout(10_000),
        headers: {
          host: target.hostname,
          'content-type': 'application/json',
          'content-length': body.length,
          'x-relaybase-delivery-id': deliveryId,
          'x-relaybase-timestamp': String(timestamp),
          'x-relaybase-signature': signature,
        },
      }, (res) => {
        const status = res.statusCode;
        res.destroy();
        if (status === undefined) reject(new Error('Missing webhook response status'));
        else resolve(status);
      });
      req.on('error', () => reject(new Error('Webhook transport failed')));
      req.end(body);
    });
  }
}
