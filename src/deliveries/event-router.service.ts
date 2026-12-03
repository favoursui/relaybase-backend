import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Injectable()
export class EventRouterService {
  // Call within the same transaction as block processing, after authoritative
  // registry updates. The caller must never route against a stale projection.
  async routeEvent(tx: Prisma.TransactionClient, eventId: string): Promise<number> {
    const event = await tx.chainEvent.findUniqueOrThrow({ where: { id: eventId } });
    const endpoints = await tx.webhookEndpoint.findMany({
      where: {
        enabled: true,
        monitor: {
          realmPath: event.realmPath, eventType: event.eventType, status: 'ACTIVE',
          project: { chainId: event.chainId, active: true },
        },
      },
      select: {
        id: true, updatedAt: true,
        monitor: { select: { version: true, project: { select: { ownerAddress: true } } } },
      },
    });
    if (!endpoints.length) return 0;
    const result = await tx.delivery.createMany({
      data: endpoints.map((endpoint) => ({
        endpointId: endpoint.id, eventId: event.id, monitorVersion: endpoint.monitor.version,
        ownerAddress: endpoint.monitor.project.ownerAddress, endpointUpdatedAt: endpoint.updatedAt,
      })),
      skipDuplicates: true,
    });
    return result.count;
  }
}
