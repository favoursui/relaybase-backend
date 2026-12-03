import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GnoRpcService } from '../blockchain/gno-rpc.service';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class IndexerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(IndexerService.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;

  constructor(private readonly db: PrismaService, private readonly config: ConfigService, private readonly rpc: GnoRpcService) {}

  onApplicationBootstrap() {
    if (this.config.get<boolean>('INDEXER_ENABLED')) this.schedule(0);
  }

  async onApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number) {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.running = this.runBatch().catch((error: unknown) => {
        this.logger.error('Indexer batch failed: ' + (error instanceof Error ? error.name : 'Unknown error'));
      }).finally(() => {
        this.running = undefined;
        this.schedule(this.config.getOrThrow<number>('INDEXER_POLL_MS'));
      });
    }, delay);
  }

  async runBatch() {
    const chainId = this.config.getOrThrow<string>('GNO_CHAIN_ID');
    const startHeight = BigInt(this.config.getOrThrow<string>('INDEXER_START_HEIGHT'));
    const tip = await this.rpc.latestHeight();
    const cursor = await this.db.chainCursor.upsert({
      where: { chainId }, update: {}, create: { chainId, lastProcessedHeight: startHeight - 1n },
    });
    if (cursor.lastProcessedHeight > tip) throw new Error('RPC tip is behind the saved cursor');
    let previous = cursor.lastProcessedHeight;
    const batch = this.config.getOrThrow<number>('INDEXER_BATCH_SIZE');
    for (let i = 0; i < batch && previous < tip && !this.stopping; i++) {
      const height = previous + 1n;
      const events = await this.rpc.eventsAt(height);
      const advanced = await this.db.$transaction(async (tx) => {
        // The compare-and-set and event writes commit together or roll back together.
        const result = await tx.chainCursor.updateMany({
          where: { chainId, lastProcessedHeight: previous },
          data: { lastProcessedHeight: height },
        });
        if (result.count !== 1) return false;
        if (events.length) await tx.chainEvent.createMany({ data: events, skipDuplicates: true });
        return true;
      });
      if (!advanced) break;
      previous = height;
    }
  }
}
