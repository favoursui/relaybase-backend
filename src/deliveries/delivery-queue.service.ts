import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { LEASE_MS, MAX_ATTEMPTS, retryDelay } from './retry-policy';

export interface Claim { id: string; attempt: number; leaseUntil: Date }
export interface Outcome {
  status: 'SUCCEEDED' | 'RETRYING' | 'FAILED' | 'CANCELED';
  responseCode?: number;
  errorCode?: string;
  durationMs?: number;
}

@Injectable()
export class DeliveryQueueService {
  constructor(private readonly db: PrismaService) {}

  async claim(chainId: string): Promise<Claim | null> {
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; attemptCount: number; status: string }[]>`
        SELECT d."id", d."attemptCount", d."status"::text AS status
        FROM "Delivery" d JOIN "ChainEvent" e ON e."id" = d."eventId"
        WHERE e."chainId" = ${chainId} AND (
          (d."status" IN ('PENDING', 'RETRYING') AND d."nextAttemptAt" <= CURRENT_TIMESTAMP)
          OR (d."status" = 'PROCESSING' AND d."leaseUntil" <= CURRENT_TIMESTAMP)
        )
        ORDER BY d."nextAttemptAt", d."id"
        LIMIT 1 FOR UPDATE OF d SKIP LOCKED
      `;
      const row = rows[0];
      if (!row) return null;
      const now = new Date();
      if (row.status === 'PROCESSING') {
        await tx.deliveryAttempt.updateMany({
          where: { deliveryId: row.id, number: row.attemptCount, finishedAt: null },
          data: { finishedAt: now, errorCode: 'LEASE_EXPIRED' },
        });
      }
      if (row.attemptCount >= MAX_ATTEMPTS) {
        await tx.delivery.update({
          where: { id: row.id }, data: { status: 'FAILED', completedAt: now, leaseUntil: null },
        });
        return null;
      }
      const attempt = row.attemptCount + 1;
      const leaseUntil = new Date(now.getTime() + LEASE_MS);
      await tx.delivery.update({
        where: { id: row.id }, data: { status: 'PROCESSING', attemptCount: attempt, leaseUntil },
      });
      await tx.deliveryAttempt.create({ data: { deliveryId: row.id, number: attempt, startedAt: now } });
      return { id: row.id, attempt, leaseUntil };
    });
  }

  async finish(claim: Claim, outcome: Outcome): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const status = outcome.status === 'RETRYING' && claim.attempt >= MAX_ATTEMPTS ? 'FAILED' : outcome.status;
      const changed = await tx.delivery.updateMany({
        where: { id: claim.id, status: 'PROCESSING', attemptCount: claim.attempt, leaseUntil: { gt: now } },
        data: {
          status, leaseUntil: null, completedAt: status === 'RETRYING' ? null : now,
          ...(status === 'RETRYING' ? { nextAttemptAt: new Date(now.getTime() + retryDelay(claim.attempt)) } : {}),
        },
      });
      if (!changed.count) return false;
      await tx.deliveryAttempt.update({
        where: { deliveryId_number: { deliveryId: claim.id, number: claim.attempt } },
        data: { finishedAt: now, responseCode: outcome.responseCode, errorCode: outcome.errorCode, durationMs: outcome.durationMs },
      });
      return true;
    });
  }
}
