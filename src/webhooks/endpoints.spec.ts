import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../app.module';
import { fixture } from '../auth/wallet-fixture';
import { configureApp } from '../configure-app';
import { PrismaService } from '../database/prisma.service';
import { RegistryService } from '../registry/registry.service';
import { WebhookCryptoService } from './webhook-crypto.service';

describe('Webhook endpoint API', () => {
  let app: INestApplication;
  let db: PrismaService;
  const owner = fixture().address;
  const stranger = fixture().address;
  const token = randomBytes(32).toString('base64url');
  const other = randomBytes(32).toString('base64url');
  const projectId = randomUUID();
  const monitorId = randomUUID();
  const realmPath = 'gno.land/r/test/demo';
  const path = '/api/v1/projects/' + projectId + '/monitors/' + monitorId + '/webhook';
  const state = { owner, version: 1, realmPath, eventType: 'Swap', status: 'ACTIVE', active: true };
  const registry = { readMonitor: jest.fn().mockResolvedValue(state) };
  const crypto = new WebhookCryptoService(new ConfigService({ WEBHOOK_ENCRYPTION_KEY: randomBytes(32).toString('base64url') }));

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(RegistryService).useValue(registry)
      .overrideProvider(WebhookCryptoService).useValue(crypto).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
    const chainId = app.get(ConfigService).getOrThrow<string>('GNO_CHAIN_ID');
    await db.authSession.createMany({ data: [
      { tokenHash: createHash('sha256').update(token).digest('hex'), address: owner, chainId, expiresAt: new Date(Date.now() + 60000) },
      { tokenHash: createHash('sha256').update(other).digest('hex'), address: stranger, chainId, expiresAt: new Date(Date.now() + 60000) },
    ] });
    await db.project.create({ data: { id: projectId, chainId, registryPath: 'gno.land/r/test/registry', onchainId: String(Date.now()), ownerAddress: owner, name: 'Demo' } });
    await db.monitor.create({ data: { id: monitorId, projectId, onchainId: '1', realmPath, eventType: 'Swap', version: 1, status: 'ACTIVE' } });
  });

  afterAll(async () => {
    if (db) {
      await db.webhookEndpoint.deleteMany({ where: { monitorId } });
      await db.monitor.deleteMany({ where: { id: monitorId } });
      await db.project.deleteMany({ where: { id: projectId } });
      await db.authSession.deleteMany({ where: { address: { in: [owner, stranger] } } });
    }
    await app?.close();
  });

  it('verifies owner and live state, encrypts credentials, rotates secrets and disables the endpoint', async () => {
    const http = request(app.getHttpServer());
    const auth = 'Bearer ' + token;
    const url = 'https://example.com/hook?token=private';
    await http.get(path).expect(401);
    await http.put(path).set('Authorization', 'Bearer ' + other).send({ url }).expect(404);
    expect(registry.readMonitor).not.toHaveBeenCalled();
    await http.put(path).set('Authorization', auth).send({ url: 'http://localhost' }).expect(400);
    registry.readMonitor.mockResolvedValueOnce({ ...state, owner: stranger });
    await http.put(path).set('Authorization', auth).send({ url }).expect(409);
    registry.readMonitor.mockRejectedValueOnce(new Error('RPC unavailable'));
    await http.put(path).set('Authorization', auth).send({ url }).expect(503);
    const first = await http.put(path).set('Authorization', auth).send({ url }).expect(200);
    expect(first.headers['cache-control']).toBe('no-store');
    expect(first.body.signingSecret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = await db.webhookEndpoint.findUniqueOrThrow({ where: { monitorId } });
    expect(stored.urlCiphertext).not.toContain('private');
    expect(stored.secretCiphertext).not.toBe(first.body.signingSecret);
    expect(crypto.open(stored.id, 'url', stored.urlCiphertext, stored.keyVersion)).toBe(url);
    expect(crypto.open(stored.id, 'secret', stored.secretCiphertext, stored.keyVersion)).toBe(first.body.signingSecret);
    const detail = await http.get(path).set('Authorization', auth).expect(200);
    expect(detail.body.endpoint.enabled).toBe(true);
    expect(JSON.stringify(detail.body)).not.toContain(first.body.signingSecret);
    expect(JSON.stringify(detail.body)).not.toContain('Ciphertext');
    const second = await http.put(path).set('Authorization', auth).send({ url }).expect(200);
    expect(second.body.endpoint.id).toBe(first.body.endpoint.id);
    expect(second.body.signingSecret).not.toBe(first.body.signingSecret);
    await http.delete(path).set('Authorization', auth).expect(200);
    expect((await db.webhookEndpoint.findUniqueOrThrow({ where: { monitorId } })).enabled).toBe(false);
  });
});
