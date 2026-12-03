import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { WebhookCryptoService } from '../webhooks/webhook-crypto.service';
import { WebhookTransportService } from '../webhooks/webhook-transport.service';
import { DeliveryQueueService, Outcome } from './delivery-queue.service';
import { classifyResponse } from './retry-policy';

export interface RegistryCheck {
  chainId: string;
  registryPath: string;
  projectOnchainId: string;
  monitorOnchainId: string;
  ownerAddress: string;
  monitorVersion: number;
  realmPath: string;
  eventType: string;
}
// A production adapter must query authoritative on-chain state and verify
// every field plus active project and monitor status. No default allow path.
export type VerifyRegistry = (check: RegistryCheck) => Promise<boolean>;

@Injectable()
export class DeliveryWorkerService {
  constructor(
    private readonly db: PrismaService,
    private readonly queue: DeliveryQueueService,
    private readonly crypto: WebhookCryptoService,
    private readonly transport: WebhookTransportService,
  ) {}

  // Intentionally not a background loop until the registry adapter is ready.
  async runOnce(chainId: string, verifyRegistry: VerifyRegistry): Promise<boolean> {
    const claim = await this.queue.claim(chainId);
    if (!claim) return false;
    const started = Date.now();
    let outcome: Outcome;
    try {
      const delivery = await this.db.delivery.findUniqueOrThrow({
        where: { id: claim.id },
        include: { event: true, endpoint: { include: { monitor: { include: { project: true } } } } },
      });
      const { event, endpoint } = delivery;
      const { monitor } = endpoint;
      const { project } = monitor;
      const matches = endpoint.enabled && project.active && monitor.status === 'ACTIVE'
        && project.chainId === chainId && event.chainId === chainId
        && event.realmPath === monitor.realmPath && event.eventType === monitor.eventType
        && project.ownerAddress === delivery.ownerAddress && monitor.version === delivery.monitorVersion
        && endpoint.updatedAt.getTime() === delivery.endpointUpdatedAt.getTime();
      if (!matches || !await verifyRegistry({
        chainId, registryPath: project.registryPath, projectOnchainId: project.onchainId,
        monitorOnchainId: monitor.onchainId, ownerAddress: delivery.ownerAddress,
        monitorVersion: delivery.monitorVersion, realmPath: event.realmPath, eventType: event.eventType,
      })) {
        outcome = { status: 'CANCELED', errorCode: 'CONFIG_CHANGED' };
      } else if (claim.leaseUntil.getTime() - Date.now() < 20_000) {
        outcome = { status: 'RETRYING', errorCode: 'LEASE_TOO_SHORT' };
      } else {
        const current = await this.db.delivery.findFirst({
          where: {
            id: claim.id, status: 'PROCESSING', attemptCount: claim.attempt,
            leaseUntil: { gt: new Date(Date.now() + 20_000) },
            endpoint: { enabled: true, updatedAt: delivery.endpointUpdatedAt,
              monitor: { status: 'ACTIVE', version: delivery.monitorVersion, realmPath: event.realmPath,
                eventType: event.eventType, project: { active: true, ownerAddress: delivery.ownerAddress, chainId } } },
          },
          select: { id: true },
        });
        if (!current) {
          outcome = { status: 'RETRYING', errorCode: 'CLAIM_CHANGED' };
        } else {
          const body = Buffer.from(JSON.stringify({
            id: event.id, deliveryId: delivery.id, chainId: event.chainId,
            transactionHash: event.txHash, eventIndex: event.eventIndex,
            blockHeight: event.blockHeight.toString(), realmPath: event.realmPath,
            eventType: event.eventType, attributes: event.attributes,
          }), 'utf8');
          const url = this.crypto.open(endpoint.id, 'url', endpoint.urlCiphertext, endpoint.keyVersion);
          const secret = this.crypto.open(endpoint.id, 'secret', endpoint.secretCiphertext, endpoint.keyVersion);
          const status = await this.transport.send(url, secret, delivery.id, body);
          outcome = { status: classifyResponse(status), responseCode: status };
        }
      }
    } catch {
      // Do not persist external error messages that may contain credentials.
      outcome = { status: 'RETRYING', errorCode: 'DELIVERY_ERROR' };
    }
    await this.queue.finish(claim, { ...outcome, durationMs: Date.now() - started });
    return true;
  }
}
