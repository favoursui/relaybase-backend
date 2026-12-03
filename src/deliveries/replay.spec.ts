import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { RegistryService } from '../registry/registry.service';
import { ReplayService } from './replay.service';

describe('Delivery replay', () => {
  const db = new PrismaClient();
  const chainId = 'replay-test-' + randomUUID();
  const identity = { chainId, address: 'owner' };
  const registry = { verify: jest.fn().mockResolvedValue(true) };
  const service = new ReplayService(db as unknown as PrismaService, registry as unknown as RegistryService);
  let sourceId: string;
  let endpointId: string;

  beforeAll(async () => {
    const project = await db.project.create({ data: { chainId, registryPath: 'gno.land/r/test/registry', onchainId: '1', ownerAddress: 'owner', name: 'Replay' } });
    const monitor = await db.monitor.create({ data: { projectId: project.id, onchainId: '1', realmPath: 'gno.land/r/test/demo', eventType: 'Swap', version: 1, status: 'ACTIVE' } });
    const endpoint = await db.webhookEndpoint.create({ data: { monitorId: monitor.id, enabled: true, urlCiphertext: 'fixture', secretCiphertext: 'fixture', keyVersion: 1 } });
    endpointId = endpoint.id;
    const event = await db.chainEvent.create({ data: { chainId, txHash: 'ABC', eventIndex: 0, blockHeight: 1n, realmPath: monitor.realmPath, eventType: 'Swap', attributes: [] } });
    const source = await db.delivery.create({ data: { eventId: event.id, endpointId, ownerAddress: 'owner', monitorVersion: 1, endpointUpdatedAt: endpoint.updatedAt, status: 'FAILED', attemptCount: 5, completedAt: new Date() } });
    sourceId = source.id;
    await db.deliveryAttempt.create({ data: { deliveryId: sourceId, number: 1, responseCode: 503 } });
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

  it('creates a fresh idempotent job, preserves history and rejects stale or unauthorized replays', async () => {
    const key = randomUUID();
    await expect(service.replay({ ...identity, address: 'stranger' }, sourceId, key)).rejects.toMatchObject({ status: 404 });
    registry.verify.mockResolvedValueOnce(false);
    await expect(service.replay(identity, sourceId, key)).rejects.toMatchObject({ status: 409 });
    const first = await service.replay(identity, sourceId, key);
    expect(first.id).not.toBe(sourceId);
    expect(first.replayOfId).toBe(sourceId);
    expect(first.status).toBe('PENDING');
    expect((await service.replay(identity, sourceId, key)).id).toBe(first.id);
    expect((await db.delivery.findUniqueOrThrow({ where: { id: first.id } })).attemptCount).toBe(0);
    expect((await db.delivery.findUniqueOrThrow({ where: { id: sourceId }, include: { attempts: true } })).attempts).toHaveLength(1);
    await expect(service.replay(identity, first.id, randomUUID())).rejects.toMatchObject({ status: 409 });
    await db.webhookEndpoint.update({ where: { id: endpointId }, data: { enabled: false } });
    await expect(service.replay(identity, sourceId, randomUUID())).rejects.toMatchObject({ status: 409 });
  });
});
