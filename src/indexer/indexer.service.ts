import { Injectable, Logger, OnApplicationBootstrap, BeforeApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GnoRpcService } from '../blockchain/gno-rpc.service';
import { RegistryService } from '../registry/registry.service';
import { EventRouterService } from '../deliveries/event-router.service';
import { PrismaService } from '../database/prisma.service';
import { workerError } from '../database/worker-error';

@Injectable()
export class IndexerService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(IndexerService.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;

  constructor(private readonly db: PrismaService, private readonly config: ConfigService, private readonly rpc: GnoRpcService, private readonly registry: RegistryService, private readonly router: EventRouterService) {}

  onApplicationBootstrap() {
    if (this.config.get<boolean>('INDEXER_ENABLED')) this.schedule(0);
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number) {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.running = this.runBatch().catch((error: unknown) => {
        this.logger.error('Indexer batch failed: ' + workerError(error));
      }).finally(() => {
        this.running = undefined;
        this.schedule(this.config.getOrThrow<number>('INDEXER_POLL_MS'));
      });
    }, delay);
  }

  async runBatch() {
    const chainId = this.config.getOrThrow<string>('GNO_CHAIN_ID');
    const startHeight = BigInt(this.config.getOrThrow<string>('INDEXER_START_HEIGHT'));
    const registryPath = this.config.get<string>('REGISTRY_PATH') ?? null;
    const tip = await this.rpc.latestHeight();
    const cursor = await this.db.chainCursor.upsert({
      where: { chainId }, update: {}, create: { chainId, lastProcessedHeight: startHeight - 1n, registryPath },
    });
    if ((cursor.registryPath ?? null) !== registryPath) throw new Error('Cursor registry configuration changed; explicit rebuild required');
    if (cursor.lastProcessedHeight > tip) throw new Error('RPC tip is behind the saved cursor');
    let previous = cursor.lastProcessedHeight;
    const batch = this.config.getOrThrow<number>('INDEXER_BATCH_SIZE');
    for (let i = 0; i < batch && previous < tip && !this.stopping; i++) {
      const height = previous + 1n;
      const events = await this.rpc.eventsAt(height);
      const advanced = await this.db.$transaction(async (tx) => {
        // The compare-and-set and event writes commit together or roll back together.
        const result = await tx.chainCursor.updateMany({
          where: { chainId, lastProcessedHeight: previous, registryPath },
          data: { lastProcessedHeight: height },
        });
        if (result.count !== 1) return false;
        if (registryPath) {
          for (const event of events) {
            const stored = await tx.chainEvent.create({ data: event, select: { id: true } });
            if (event.realmPath === registryPath) await this.registry.apply(tx, event);
            await this.router.routeEvent(tx, stored.id);
          }
        } else if (events.length) await tx.chainEvent.createMany({ data: events, skipDuplicates: true });
        return true;
      });
      if (!advanced) break;
      previous = height;
    }
  }
}
