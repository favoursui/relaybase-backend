import { randomBytes, randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { fixture } from '../auth/wallet-fixture';
import { GnoRpcService, IndexedEvent } from '../blockchain/gno-rpc.service';
import { PrismaService } from '../database/prisma.service';
import { IndexerService } from '../indexer/indexer.service';
import { RegistryService } from '../registry/registry.service';
import { EndpointsService } from '../webhooks/endpoints.service';
import { WebhookCryptoService } from '../webhooks/webhook-crypto.service';
import { WebhookTransportService } from '../webhooks/webhook-transport.service';
import { ObservabilityService } from '../observability/observability.service';
import { EventRouterService } from './event-router.service';
import { DeliveryQueueService } from './delivery-queue.service';
import { DeliveryWorkerService } from './delivery-worker.service';
import { ReplayService } from './replay.service';

describe('Event delivery pipeline', () => {
  const db = new PrismaClient();
  const prisma = db as unknown as PrismaService;
  const chainId = 'pipeline-' + randomUUID();
  const address = fixture().address;
  const identity = { address, chainId };
  const registryPath = 'gno.land/r/test/registry';
  const realmPath = 'gno.land/r/test/demo';
  const config = new ConfigService({
    GNO_CHAIN_ID: chainId, REGISTRY_PATH: registryPath,
    INDEXER_START_HEIGHT: '1', INDEXER_BATCH_SIZE: 10,
    WEBHOOK_ENCRYPTION_KEY: randomBytes(32).toString('base64url'),
  });

  function event(height: number, path: string, type: string, attributes: Record<string, string>, eventIndex = 0): IndexedEvent {
    return {
      chainId, txHash: height.toString(16).padStart(64, '0').toUpperCase(), eventIndex,
      blockHeight: BigInt(height), realmPath: path, eventType: type,
      attributes: Object.entries(attributes).map(([key, value]) => ({ key, value })),
    };
  }

  const blocks = new Map<bigint, IndexedEvent[]>([
    [1n, [
      event(1, registryPath, 'ProjectRegistered', { projectId: '1', owner: address, name: 'Pipeline' }),
      event(1, registryPath, 'MonitorUpdated', {
        projectId: '1', monitorId: '1', owner: address, realmPath, eventType: 'DemoEvent', version: '1', status: 'ACTIVE',
      }, 1),
    ]],
    [2n, [
      event(2, realmPath, 'DemoEvent', { reference: 'pipeline-test' }),
      event(2, realmPath, 'IgnoredEvent', { reference: 'not-matched' }, 1),
    ]],
  ]);

  afterAll(async () => {
    try {
      await db.deliveryAttempt.deleteMany({ where: { delivery: { event: { chainId } } } });
      await db.delivery.deleteMany({ where: { event: { chainId }, replayOfId: { not: null } } });
      await db.delivery.deleteMany({ where: { event: { chainId } } });
      await db.webhookEndpoint.deleteMany({ where: { monitor: { project: { chainId } } } });
      await db.monitor.deleteMany({ where: { project: { chainId } } });
      await db.project.deleteMany({ where: { chainId } });
      await db.chainEvent.deleteMany({ where: { chainId } });
      await db.chainCursor.deleteMany({ where: { chainId } });
    } finally { await db.$disconnect(); }
  });

  it('projects registry state, routes matching events, retries, and replays with durable history', async () => {
    const latestHeight = jest.fn().mockResolvedValue(1n);
    const rpc = {
      latestHeight,
      eventsAt: jest.fn(async (height: bigint) => blocks.get(height) ?? []),
      render: jest.fn().mockResolvedValue('RB1|' + address + '|1|' + realmPath + '|DemoEvent|ACTIVE|true'),
    } as unknown as GnoRpcService;
    const registry = new RegistryService(config, rpc);
    const indexer = new IndexerService(prisma, config, rpc, registry, new EventRouterService());
    const crypto = new WebhookCryptoService(config);
    const endpointService = new EndpointsService(prisma, registry, crypto);
    const queue = new DeliveryQueueService(prisma);
    const send = jest.fn().mockResolvedValueOnce(503).mockResolvedValue(204);
    const worker = new DeliveryWorkerService(prisma, queue, crypto, { send } as unknown as WebhookTransportService);
    const run = () => worker.runOnce(chainId, check => registry.verify(check));

    await indexer.runBatch();
    const project = await db.project.findFirstOrThrow({ where: { chainId }, include: { monitors: true } });
    expect(project.ownerAddress).toBe(address);
    expect(project.monitors).toHaveLength(1);
    const configured = await endpointService.configure(identity, project.id, project.monitors[0].id, 'https://example.com/webhook');
    expect(configured.signingSecret).toHaveLength(43);

    latestHeight.mockResolvedValue(2n);
    await indexer.runBatch();
    await indexer.runBatch();
    expect((await db.chainCursor.findUniqueOrThrow({ where: { chainId } })).lastProcessedHeight).toBe(2n);
    expect(await db.chainEvent.count({ where: { chainId } })).toBe(4);
    const jobs = await db.delivery.findMany({ where: { event: { chainId } } });
    expect(jobs).toHaveLength(1);
    const job = jobs[0];

    expect(await run()).toBe(true);
    expect((await db.delivery.findUniqueOrThrow({ where: { id: job.id } })).status).toBe('RETRYING');
    expect(await run()).toBe(false);
    // Move only the test job's retry timestamp instead of sleeping for 15 seconds.
    await db.delivery.update({ where: { id: job.id }, data: { nextAttemptAt: new Date(0) } });
    expect(await run()).toBe(true);
    const completed = await db.delivery.findUniqueOrThrow({ where: { id: job.id }, include: { attempts: { orderBy: { number: 'asc' } } } });
    expect(completed.status).toBe('SUCCEEDED');
    expect(completed.attempts.map(a => a.responseCode)).toEqual([503, 204]);
    expect(send.mock.calls[0].slice(0, 3)).toEqual(['https://example.com/webhook', configured.signingSecret, job.id]);
    expect(JSON.parse(send.mock.calls[0][3].toString())).toMatchObject({ deliveryId: job.id, eventType: 'DemoEvent', blockHeight: '2' });
    expect(send.mock.calls[0][3].equals(send.mock.calls[1][3])).toBe(true);

    const replay = new ReplayService(prisma, registry);
    const key = randomUUID();
    const repeated = await replay.replay(identity, job.id, key);
    expect((await replay.replay(identity, job.id, key)).id).toBe(repeated.id);
    expect(await run()).toBe(true);
    expect(send.mock.calls[2][2]).toBe(repeated.id);
    expect(repeated.id).not.toBe(job.id);

    const analytics = await new ObservabilityService(prisma).analytics(identity, 7);
    expect(analytics).toMatchObject({ projects: 1, activeMonitors: 1, matchedEvents: 1, totalDeliveries: 2, successRate: 1 });
  }, 30_000);
});
