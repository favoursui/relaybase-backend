import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { Identity } from '../auth/auth.service';
import { PrismaService } from '../database/prisma.service';
import { RegistryService } from '../registry/registry.service';
import { WebhookCryptoService } from './webhook-crypto.service';

const safeEndpoint = { id: true, monitorId: true, enabled: true, createdAt: true, updatedAt: true } satisfies Prisma.WebhookEndpointSelect;
const monitorInclude = { project: true, endpoint: { select: safeEndpoint } } satisfies Prisma.MonitorInclude;
type MonitorRecord = Prisma.MonitorGetPayload<{ include: typeof monitorInclude }>;

@Injectable()
export class EndpointsService {
  constructor(private readonly db: PrismaService, private readonly registry: RegistryService, private readonly crypto: WebhookCryptoService) {}

  private async ownedMonitor(tx: Prisma.TransactionClient, identity: Identity, projectId: string, monitorId: string): Promise<MonitorRecord> {
    const monitor = await tx.monitor.findFirst({
      where: { id: monitorId, projectId, project: { chainId: identity.chainId, ownerAddress: identity.address } },
      include: monitorInclude,
    });
    if (!monitor) throw new NotFoundException('Monitor not found');
    return monitor;
  }

  private check(monitor: MonitorRecord) {
    return {
      chainId: monitor.project.chainId, registryPath: monitor.project.registryPath,
      projectOnchainId: monitor.project.onchainId, monitorOnchainId: monitor.onchainId,
      ownerAddress: monitor.project.ownerAddress, monitorVersion: monitor.version,
      realmPath: monitor.realmPath, eventType: monitor.eventType,
    };
  }

  async get(identity: Identity, projectId: string, monitorId: string) {
    const monitor = await this.ownedMonitor(this.db, identity, projectId, monitorId);
    return { configured: monitor.endpoint !== null, endpoint: monitor.endpoint };
  }

  private async assertCurrent(monitor: MonitorRecord, requireActive: boolean) {
    let state: Awaited<ReturnType<RegistryService['readMonitor']>>;
    try { state = await this.registry.readMonitor(this.check(monitor)); }
    catch { throw new ServiceUnavailableException('Registry verification unavailable'); }
    if (!state || state.owner !== monitor.project.ownerAddress
      || state.version !== monitor.version || state.realmPath !== monitor.realmPath
      || state.eventType !== monitor.eventType || state.status !== monitor.status) {
      throw new ConflictException('Registry state has changed; refresh after synchronization');
    }
    if (requireActive && (!state.active || state.status !== 'ACTIVE' || !monitor.project.active)) {
      throw new ConflictException('Only active monitors can configure a webhook');
    }
  }

  private async mutate<T>(identity: Identity, original: MonitorRecord, operation: (tx: Prisma.TransactionClient, current: MonitorRecord) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(async (tx) => {
        // Serialize changes to the same monitor, including first endpoint creation.
        await tx.$queryRaw`SELECT "id" FROM "Monitor" WHERE "id" = ${original.id} FOR UPDATE`;
        const current = await this.ownedMonitor(tx, identity, original.projectId, original.id);
        if (current.version !== original.version || current.status !== original.status
          || current.project.active !== original.project.active
          || current.endpoint?.id !== original.endpoint?.id
          || current.endpoint?.updatedAt.getTime() !== original.endpoint?.updatedAt.getTime()) {
          throw new ConflictException('Configuration changed; refresh and retry');
        }
        return operation(tx, current);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
        throw new ConflictException('Concurrent configuration change; refresh and retry');
      }
      throw error;
    }
  }

  async configure(identity: Identity, projectId: string, monitorId: string, url: string) {
    const monitor = await this.ownedMonitor(this.db, identity, projectId, monitorId);
    await this.assertCurrent(monitor, true);
    const id = monitor.endpoint?.id ?? randomUUID();
    const secret = this.crypto.generateSigningSecret();
    let urlCiphertext: string;
    let secretCiphertext: string;
    try {
      urlCiphertext = this.crypto.seal(id, 'url', url);
      secretCiphertext = this.crypto.seal(id, 'secret', secret);
    } catch { throw new ServiceUnavailableException('Webhook encryption unavailable'); }
    const endpoint = await this.mutate(identity, monitor, async (tx, current) => {
      // Strictly increase the revision even for updates within the same millisecond.
      const updatedAt = new Date(Math.max(Date.now(), (current.endpoint?.updatedAt.getTime() ?? 0) + 1));
      const data = { urlCiphertext, secretCiphertext, keyVersion: 1, enabled: true, updatedAt };
      return tx.webhookEndpoint.upsert({
        where: { monitorId }, create: { id, monitorId, ...data }, update: data, select: safeEndpoint,
      });
    });
    return { endpoint, signingSecret: secret };
  }

  async disable(identity: Identity, projectId: string, monitorId: string) {
    const monitor = await this.ownedMonitor(this.db, identity, projectId, monitorId);
    await this.assertCurrent(monitor, false);
    return this.mutate(identity, monitor, async (tx, current) => {
      if (!current.endpoint || !current.endpoint.enabled) return { configured: current.endpoint !== null, endpoint: current.endpoint };
      const endpoint = await tx.webhookEndpoint.update({
        where: { id: current.endpoint.id },
        data: { enabled: false, updatedAt: new Date(Math.max(Date.now(), current.endpoint.updatedAt.getTime() + 1)) },
        select: safeEndpoint,
      });
      return { configured: true, endpoint };
    });
  }
}
