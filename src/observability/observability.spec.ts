import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../app.module';
import { fixture } from '../auth/wallet-fixture';
import { configureApp } from '../configure-app';
import { PrismaService } from '../database/prisma.service';

describe('Delivery observability API', () => {
  let app: INestApplication;
  let db: PrismaService;
  let chainId: string;
  const owner = fixture().address;
  const stranger = fixture().address;
  const token = randomBytes(32).toString('base64url');
  const otherToken = randomBytes(32).toString('base64url');
  const registryPath = 'gno.land/r/test/' + randomUUID();
  const projectId = randomUUID();
  const eventId = randomUUID();
  let deliveryId: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
    chainId = app.get(ConfigService).getOrThrow<string>('GNO_CHAIN_ID');
    await db.authSession.createMany({ data: [
      { tokenHash: createHash('sha256').update(token).digest('hex'), address: owner, chainId, expiresAt: new Date(Date.now() + 60_000) },
      { tokenHash: createHash('sha256').update(otherToken).digest('hex'), address: stranger, chainId, expiresAt: new Date(Date.now() + 60_000) },
    ] });
    const project = await db.project.create({ data: { id: projectId, chainId, registryPath, onchainId: '1', ownerAddress: owner, name: 'Test' } });
    const monitor = await db.monitor.create({ data: { projectId: project.id, onchainId: '1', realmPath: 'gno.land/r/test/demo', eventType: 'Swap', version: 1, status: 'ACTIVE' } });
    const endpoint = await db.webhookEndpoint.create({ data: { monitorId: monitor.id, enabled: true, urlCiphertext: 'private-url', secretCiphertext: 'private-secret', keyVersion: 1 } });
    await db.chainEvent.create({ data: { id: eventId, chainId, txHash: randomUUID(), eventIndex: 0, blockHeight: 9007199254740993n, realmPath: monitor.realmPath, eventType: 'Swap', attributes: [{ key: 'amount', value: '100' }] } });
    const delivery = await db.delivery.create({ data: { endpointId: endpoint.id, eventId, monitorVersion: 1, ownerAddress: owner, endpointUpdatedAt: endpoint.updatedAt, status: 'SUCCEEDED', attemptCount: 1, completedAt: new Date() } });
    deliveryId = delivery.id;
    await db.deliveryAttempt.create({ data: { deliveryId, number: 1, responseCode: 204, finishedAt: new Date(), durationMs: 100 } });
  });

  afterAll(async () => {
    if (db) {
      await db.deliveryAttempt.deleteMany({ where: { delivery: { eventId } } });
      await db.delivery.deleteMany({ where: { eventId } });
      await db.chainEvent.deleteMany({ where: { id: eventId } });
      await db.webhookEndpoint.deleteMany({ where: { monitor: { projectId } } });
      await db.monitor.deleteMany({ where: { projectId } });
      await db.project.deleteMany({ where: { id: projectId } });
      await db.authSession.deleteMany({ where: { address: { in: [owner, stranger] } } });
    }
    await app?.close();
  });

  it('serializes large heights and exposes only safe fields', async () => {
    const http = request(app.getHttpServer());
    const auth = 'Bearer ' + token;
    await http.get('/api/v1/events').expect(401);
    const events = await http.get('/api/v1/events?projectId=' + projectId).set('Authorization', auth).expect(200);
    expect(events.body.items[0].blockHeight).toBe('9007199254740993');
    const deliveries = await http.get('/api/v1/deliveries?status=SUCCEEDED').set('Authorization', auth).expect(200);
    expect(deliveries.body.items).toHaveLength(1);
    const detail = await http.get('/api/v1/deliveries/' + deliveryId).set('Authorization', auth).expect(200);
    expect(detail.body.attempts[0].responseCode).toBe(204);
    expect(JSON.stringify(detail.body)).not.toContain('private-');
    expect(detail.headers['cache-control']).toBe('no-store');
    const analytics = await http.get('/api/v1/analytics?days=7&projectId=' + projectId).set('Authorization', auth).expect(200);
    expect(analytics.body).toMatchObject({ totalDeliveries: 1, matchedEvents: 1, activeMonitors: 1, successRate: 1 });
    await http.get('/api/v1/analytics?days=31').set('Authorization', auth).expect(400);
  });

  it('denies strangers and prevents ownership transfers exposing previous delivery history', async () => {
    const http = request(app.getHttpServer());
    const other = 'Bearer ' + otherToken;
    await http.get('/api/v1/deliveries/' + deliveryId).set('Authorization', other).expect(404);
    await http.get('/api/v1/events').set('Authorization', other).expect(200).expect({ items: [], nextCursor: null });
    try {
      await db.project.update({ where: { id: projectId }, data: { ownerAddress: stranger } });
      await http.get('/api/v1/deliveries/' + deliveryId).set('Authorization', other).expect(404);
      await http.get('/api/v1/deliveries/' + deliveryId).set('Authorization', 'Bearer ' + token).expect(404);
    } finally {
      await db.project.update({ where: { id: projectId }, data: { ownerAddress: owner } });
    }
  });
});
