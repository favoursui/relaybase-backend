import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Identity } from '../auth/auth.service';
import { PrismaService } from '../database/prisma.service';
import { RegistryService } from '../registry/registry.service';

const include = { event: true, endpoint: { include: { monitor: { include: { project: true } } } } } satisfies Prisma.DeliveryInclude;
type Source = Prisma.DeliveryGetPayload<{ include: typeof include }>;
const select = { id: true, replayOfId: true, status: true, createdAt: true } satisfies Prisma.DeliverySelect;

@Injectable()
export class ReplayService {
  constructor(private readonly db: PrismaService, private readonly registry: RegistryService) {}

  private async source(tx: Prisma.TransactionClient, identity: Identity, id: string): Promise<Source> {
    const row = await tx.delivery.findFirst({
      where: { id, ownerAddress: identity.address, event: { chainId: identity.chainId },
        endpoint: { monitor: { project: { ownerAddress: identity.address, chainId: identity.chainId } } } },
      include,
    });
    if (!row) throw new NotFoundException('Delivery not found');
    return row;
  }

  private eligible(row: Source) {
    const { endpoint, event } = row;
    const { monitor } = endpoint;
    const { project } = monitor;
    if (!['SUCCEEDED', 'FAILED'].includes(row.status) || !endpoint.enabled || !project.active || monitor.status !== 'ACTIVE'
      || monitor.realmPath !== event.realmPath || monitor.eventType !== event.eventType
      || row.monitorVersion !== monitor.version || row.endpointUpdatedAt.getTime() !== endpoint.updatedAt.getTime()) {
      throw new ConflictException('Replay requires a completed delivery and unchanged active configuration');
    }
  }

  async replay(identity: Identity, id: string, key: string) {
    const original = await this.source(this.db, identity, id);
    const replayKey = id + ':' + key;
    const unique = { endpointId_eventId_replayKey: { endpointId: original.endpointId, eventId: original.eventId, replayKey } };
    const existing = await this.db.delivery.findUnique({ where: unique, select });
    if (existing) return existing;
    this.eligible(original);
    const { monitor } = original.endpoint;
    const { project } = monitor;
    let verified: boolean;
    try {
      verified = await this.registry.verify({ chainId: identity.chainId, registryPath: project.registryPath,
        projectOnchainId: project.onchainId, monitorOnchainId: monitor.onchainId,
        ownerAddress: identity.address, monitorVersion: monitor.version, realmPath: monitor.realmPath, eventType: monitor.eventType });
    } catch { throw new ServiceUnavailableException('Registry verification unavailable'); }
    if (!verified) throw new ConflictException('Registry configuration changed');
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Monitor" WHERE "id" = ${monitor.id} FOR UPDATE`;
        const current = await this.source(tx, identity, id);
        const existing = await tx.delivery.findUnique({ where: unique, select });
        if (existing) return existing;
        this.eligible(current);
        if (current.monitorVersion !== original.monitorVersion || current.endpointUpdatedAt.getTime() !== original.endpointUpdatedAt.getTime()) {
          throw new ConflictException('Configuration changed');
        }
        return tx.delivery.create({ data: {
          endpointId: current.endpointId, eventId: current.eventId, ownerAddress: identity.address,
          monitorVersion: current.monitorVersion, endpointUpdatedAt: current.endpointUpdatedAt,
          replayOfId: id, replayKey,
        }, select });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002','P2034'].includes(error.code)) {
        await this.source(this.db, identity, id);
        const existing = await this.db.delivery.findUnique({ where: unique, select });
        if (existing) return existing;
        throw new ConflictException('Concurrent replay; retry with the same idempotency key');
      }
      throw error;
    }
  }
}
