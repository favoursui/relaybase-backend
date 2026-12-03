import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { GnoRpcService, IndexedEvent } from '../blockchain/gno-rpc.service';
import { RegistryCheck } from '../deliveries/delivery-worker.service';
import { parseMonitorSnapshot, parseRegistryEvent, registryId } from './registry-protocol';

@Injectable()
export class RegistryService {
  constructor(private readonly config: ConfigService, private readonly rpc: GnoRpcService) {}

  async apply(tx: Prisma.TransactionClient, event: IndexedEvent) {
    const path = this.config.getOrThrow<string>('REGISTRY_PATH');
    if (event.realmPath !== path || event.chainId !== this.config.getOrThrow<string>('GNO_CHAIN_ID')) {
      throw new Error('Untrusted registry event');
    }
    const parsed = parseRegistryEvent(event);
    if (parsed.type === 'ProjectRegistered') {
      const data = parsed.data;
      await tx.project.create({ data: {
        chainId: event.chainId, registryPath: path, onchainId: data.projectId, ownerAddress: data.owner, name: data.name,
      } });
      return;
    }
    const data = parsed.data;
    const project = await tx.project.findUniqueOrThrow({ where: { chainId_registryPath_onchainId: {
      chainId: event.chainId, registryPath: path, onchainId: data.projectId,
    } } });
    if (project.ownerAddress !== data.owner) throw new Error('Registry owner mismatch');
    const existing = await tx.monitor.findUnique({ where: { projectId_onchainId: { projectId: project.id, onchainId: data.monitorId } } });
    const fields = { realmPath: data.realmPath, eventType: data.eventType, status: data.status, version: data.version };
    if (!existing) {
      if (data.version !== 1 || data.status !== 'ACTIVE') throw new Error('Missing initial monitor event');
      await tx.monitor.create({ data: { ...fields, projectId: project.id, onchainId: data.monitorId } });
      return;
    }
    if (existing.status === 'DELETED' || data.version !== existing.version + 1) throw new Error('Invalid monitor version transition');
    await tx.monitor.update({ where: { id: existing.id }, data: fields });
  }

  async readMonitor(check: Pick<RegistryCheck, 'chainId' | 'registryPath' | 'projectOnchainId' | 'monitorOnchainId'>) {
    if (check.chainId !== this.config.getOrThrow<string>('GNO_CHAIN_ID')
      || check.registryPath !== this.config.getOrThrow<string>('REGISTRY_PATH')) return null;
    const project = registryId.parse(check.projectOnchainId);
    const monitor = registryId.parse(check.monitorOnchainId);
    await this.rpc.latestHeight();
    return parseMonitorSnapshot(await this.rpc.render(check.registryPath, 'api/monitor/' + project + '/' + monitor));
  }

  async verify(check: RegistryCheck): Promise<boolean> {
    const state = await this.readMonitor(check);
    return state !== null && state.owner === check.ownerAddress && state.version === check.monitorVersion
      && state.realmPath === check.realmPath && state.eventType === check.eventType && state.status === 'ACTIVE' && state.active;
  }
}
