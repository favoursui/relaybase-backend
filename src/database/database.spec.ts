import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

describe('Database constraints', () => {
  const db = new PrismaClient();

  afterAll(async () => { await db.$disconnect(); });

  it('deduplicates chain events using their transaction position', async () => {
    const chainId = `test-${randomUUID()}`;
    const data = {
      chainId,
      txHash: 'ABCD',
      eventIndex: 0,
      blockHeight: 1n,
      realmPath: 'gno.land/r/demo/events',
      eventType: 'Demo',
      attributes: { value: 'test' },
    };
    try {
      await db.chainEvent.create({ data });
      await expect(db.chainEvent.create({ data })).rejects.toMatchObject({ code: 'P2002' });
      await db.chainEvent.create({ data: { ...data, eventIndex: 1 } });
      expect(await db.chainEvent.count({ where: { chainId } })).toBe(2);
    } finally {
      await db.chainEvent.deleteMany({ where: { chainId } });
    }
  });
});
