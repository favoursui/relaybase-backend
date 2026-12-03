import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { EventRouterService } from './event-router.service';
import { DeliveryQueueService } from './delivery-queue.service';

describe('Durable event routing and delivery queue', () => {
  const db = new PrismaClient();
  const chainId = 'delivery-test-' + randomUUID();
  const router = new EventRouterService();
  const queue = new DeliveryQueueService(db as unknown as PrismaService);
  let eventId: string;
  let endpointId: string;

  beforeAll(async () => {
    const project = await db.project.create({ data: { chainId, registryPath: 'gno.land/r/test/registry', onchainId: '1', ownerAddress: 'owner', name: 'Test' } });
    const monitor = await db.monitor.create({ data: { projectId: project.id, onchainId: '1', realmPath: 'gno.land/r/test/demo', eventType: 'Swap', version: 1, status: 'ACTIVE' } });
    const endpoint = await db.webhookEndpoint.create({ data: { monitorId: monitor.id, enabled: true, urlCiphertext: 'fixture', secretCiphertext: 'fixture', keyVersion: 1 } });
    endpointId = endpoint.id;
    const event = await db.chainEvent.create({ data: { chainId, txHash: 'ABC', eventIndex: 0, blockHeight: 1n, realmPath: monitor.realmPath, eventType: 'Swap', attributes: [] } });
    eventId = event.id;
  });

  afterAll(async () => {
    await db.deliveryAttempt.deleteMany({ where: { delivery: { event: { chainId } } } });
    await db.delivery.deleteMany({ where: { event: { chainId } } });
    await db.chainEvent.deleteMany({ where: { chainId } });
    await db.webhookEndpoint.deleteMany({ where: { monitor: { project: { chainId } } } });
    await db.monitor.deleteMany({ where: { project: { chainId } } });
    await db.project.deleteMany({ where: { chainId } });
    await db.$disconnect();
  });

  it('routes matching events once and fences concurrent or expired attempts', async () => {
    expect(await db.$transaction((tx) => router.routeEvent(tx, eventId))).toBe(1);
    expect(await db.$transaction((tx) => router.routeEvent(tx, eventId))).toBe(0);
    const delivery = await db.delivery.findUniqueOrThrow({ where: { endpointId_eventId_replayKey: { endpointId, eventId, replayKey: 'automatic' } } });
    expect(delivery.ownerAddress).toBe('owner');
    expect(delivery.monitorVersion).toBe(1);
    const claims = await Promise.all([queue.claim(chainId), queue.claim(chainId)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    const first = claims.find((claim) => claim !== null)!;
    expect(first.attempt).toBe(1);
    await db.delivery.update({ where: { id: first.id }, data: { leaseUntil: new Date(0) } });
    const second = (await queue.claim(chainId))!;
    expect(second.attempt).toBe(2);
    expect(await queue.finish(first, { status: 'SUCCEEDED' })).toBe(false);
    expect(await queue.finish(second, { status: 'RETRYING', responseCode: 503 })).toBe(true);
    const row = await db.delivery.findUniqueOrThrow({ where: { id: first.id }, include: { attempts: { orderBy: { number: 'asc' } } } });
    expect(row.status).toBe('RETRYING');
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    expect(row.attempts[0].errorCode).toBe('LEASE_EXPIRED');
    expect(row.attempts[1].responseCode).toBe(503);
    expect(await queue.claim(chainId)).toBeNull();
    await db.delivery.update({ where: { id: first.id }, data: { nextAttemptAt: new Date(0) } });
    const third = (await queue.claim(chainId))!;
    expect(await queue.finish(third, { status: 'SUCCEEDED', responseCode: 204 })).toBe(true);
    expect(await queue.claim(chainId)).toBeNull();
  });
});
