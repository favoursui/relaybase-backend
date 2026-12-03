import { Injectable, NotFoundException } from '@nestjs/common';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { Identity } from '../auth/auth.service';
import { PrismaService } from '../database/prisma.service';

export interface Page { limit: number; cursor?: string }
const eventSelect = {
  id: true, chainId: true, txHash: true, eventIndex: true, blockHeight: true,
  realmPath: true, eventType: true, attributes: true, observedAt: true,
} satisfies Prisma.ChainEventSelect;
const deliverySelect = {
  id: true, eventId: true, endpointId: true, monitorVersion: true, replayOfId: true,
  status: true, attemptCount: true, nextAttemptAt: true, completedAt: true,
  createdAt: true, updatedAt: true,
  endpoint: { select: { monitorId: true } },
  event: { select: eventSelect },
} satisfies Prisma.DeliverySelect;
const attemptSelect = {
  id: true, number: true, responseCode: true, errorCode: true, durationMs: true,
  startedAt: true, finishedAt: true,
} satisfies Prisma.DeliveryAttemptSelect;

@Injectable()
export class ObservabilityService {
  constructor(private readonly db: PrismaService) {}

  private scope(identity: Identity, projectId?: string): Prisma.DeliveryWhereInput {
    return {
      ownerAddress: identity.address,
      event: { chainId: identity.chainId },
      endpoint: { monitor: { project: {
        chainId: identity.chainId, ownerAddress: identity.address,
        ...(projectId ? { id: projectId } : {}),
      } } },
    };
  }

  private eventJson<T extends { blockHeight: bigint }>(event: T) {
    return { ...event, blockHeight: event.blockHeight.toString() };
  }

  private deliveryJson<T extends { event: { blockHeight: bigint } }>(delivery: T) {
    return { ...delivery, event: this.eventJson(delivery.event) };
  }

  private page<T extends { id: string }>(rows: T[], limit: number) {
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
  }

  async events(identity: Identity, page: Page, projectId?: string) {
    const rows = await this.db.chainEvent.findMany({
      where: {
        chainId: identity.chainId,
        deliveries: { some: this.scope(identity, projectId) },
        ...(page.cursor ? { id: { lt: page.cursor } } : {}),
      },
      orderBy: { id: 'desc' }, take: page.limit + 1, select: eventSelect,
    });
    const result = this.page(rows, page.limit);
    return { ...result, items: result.items.map((row) => this.eventJson(row)) };
  }

  async deliveries(identity: Identity, page: Page, projectId?: string, status?: DeliveryStatus) {
    const rows = await this.db.delivery.findMany({
      where: { ...this.scope(identity, projectId), ...(status ? { status } : {}), ...(page.cursor ? { id: { lt: page.cursor } } : {}) },
      orderBy: { id: 'desc' }, take: page.limit + 1, select: deliverySelect,
    });
    const result = this.page(rows, page.limit);
    return { ...result, items: result.items.map((row) => this.deliveryJson(row)) };
  }

  async delivery(identity: Identity, id: string) {
    const row = await this.db.delivery.findFirst({
      where: { ...this.scope(identity), id },
      select: { ...deliverySelect, attempts: { orderBy: { number: 'asc' }, select: attemptSelect } },
    });
    if (!row) throw new NotFoundException('Delivery not found');
    return this.deliveryJson(row);
  }

  async analytics(identity: Identity, days: number, projectId?: string) {
    const until = new Date();
    const since = new Date(until.getTime() - days * 86400000);
    return this.db.$transaction(async (tx) => {
      const scope = this.scope(identity, projectId);
      const where = { ...scope, createdAt: { gte: since, lte: until } };
      const projectScope = { chainId: identity.chainId, ownerAddress: identity.address, ...(projectId ? { id: projectId } : {}) };
      const [groups, events, projects, activeMonitors] = await Promise.all([
        tx.delivery.groupBy({ by: ['status'], where, _count: { _all: true } }),
        tx.chainEvent.count({ where: { chainId: identity.chainId, deliveries: { some: where } } }),
        tx.project.count({ where: projectScope }),
        tx.monitor.count({ where: { status: 'ACTIVE', project: { ...projectScope, active: true } } }),
      ]);
      const counts = { PENDING: 0, PROCESSING: 0, RETRYING: 0, SUCCEEDED: 0, FAILED: 0, CANCELED: 0 };
      for (const group of groups) counts[group.status] = group._count._all;
      const terminal = counts.SUCCEEDED + counts.FAILED;
      return {
        since, until, projects, activeMonitors, matchedEvents: events,
        totalDeliveries: Object.values(counts).reduce((total, value) => total + value, 0),
        deliveryStatuses: counts,
        successRate: terminal ? counts.SUCCEEDED / terminal : null,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
}
