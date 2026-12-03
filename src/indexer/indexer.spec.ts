import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { GnoRpcService } from '../blockchain/gno-rpc.service';
import { RegistryService } from '../registry/registry.service';
import { EventRouterService } from '../deliveries/event-router.service';
import { IndexerService } from './indexer.service';

describe('Indexer cursor', () => {
  const chainId = 'indexer-test';
  const config = new ConfigService({ GNO_CHAIN_ID: chainId, INDEXER_START_HEIGHT: '7', INDEXER_BATCH_SIZE: 2 });
  it('commits events and cursor advancement in the same transaction', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const createMany = jest.fn().mockResolvedValue({ count: 1 });
    const db = {
      chainCursor: { upsert: jest.fn().mockResolvedValue({ lastProcessedHeight: 6n }) },
      $transaction: jest.fn().mockImplementation(async (fn) => fn({ chainCursor: { updateMany }, chainEvent: { createMany } })),
    };
    const event = { chainId, txHash: 'ABC', eventIndex: 0, blockHeight: 7n, realmPath: 'gno.land/r/demo/token', eventType: 'Transfer', attributes: [] };
    const rpc = { latestHeight: jest.fn().mockResolvedValue(8n), eventsAt: jest.fn().mockResolvedValueOnce([event]).mockResolvedValueOnce([]) };
    await new IndexerService(db as unknown as PrismaService, config, rpc as unknown as GnoRpcService, {} as RegistryService, {} as EventRouterService).runBatch();
    expect(updateMany).toHaveBeenNthCalledWith(1, { where: { chainId, lastProcessedHeight: 6n, registryPath: null }, data: { lastProcessedHeight: 7n } });
    expect(updateMany).toHaveBeenNthCalledWith(2, { where: { chainId, lastProcessedHeight: 7n, registryPath: null }, data: { lastProcessedHeight: 8n } });
    expect(createMany).toHaveBeenCalledWith({ data: [event], skipDuplicates: true });
    expect(db.$transaction).toHaveBeenCalledTimes(2);
  });

  it('does not advance the cursor when RPC fails', async () => {
    const db = { chainCursor: { upsert: jest.fn().mockResolvedValue({ lastProcessedHeight: 6n }) }, $transaction: jest.fn() };
    const rpc = { latestHeight: jest.fn().mockResolvedValue(7n), eventsAt: jest.fn().mockRejectedValue(new Error('RPC unavailable')) };
    await expect(new IndexerService(db as unknown as PrismaService, config, rpc as unknown as GnoRpcService, {} as RegistryService, {} as EventRouterService).runBatch()).rejects.toThrow('RPC unavailable');
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
