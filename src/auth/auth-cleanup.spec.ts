import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuthCleanupService } from './auth-cleanup.service';

describe('Expired authentication cleanup', () => {
  const db = new PrismaClient();
  const address = 'cleanup-' + randomUUID();
  const now = new Date();
  const past = new Date(now.getTime() - 60_000);
  const future = new Date(now.getTime() + 60_000);
  const expired = randomUUID();
  const valid = randomUUID();

  afterAll(async () => {
    await db.authChallenge.deleteMany({ where: { address } });
    await db.authSession.deleteMany({ where: { address } });
    await db.$disconnect();
  });

  it('removes expired records without removing valid sessions or replay protection', async () => {
    await db.authChallenge.createMany({ data: [
      { id: expired, address, chainId: 'dev', message: 'expired', expiresAt: past },
      { id: valid, address, chainId: 'dev', message: 'used', expiresAt: future, usedAt: now },
    ] });
    await db.authSession.createMany({ data: [
      { tokenHash: expired, address, chainId: 'dev', expiresAt: past },
      { tokenHash: valid, address, chainId: 'dev', expiresAt: future },
    ] });
    await new AuthCleanupService(db as PrismaService).purgeExpired(now);
    expect(await db.authChallenge.findUnique({ where: { id: expired } })).toBeNull();
    expect(await db.authSession.findUnique({ where: { tokenHash: expired } })).toBeNull();
    expect(await db.authChallenge.findUnique({ where: { id: valid } })).toMatchObject({ usedAt: now });
    expect(await db.authSession.findUnique({ where: { tokenHash: valid } })).not.toBeNull();
  });
});
