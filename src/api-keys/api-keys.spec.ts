import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { ApiKeysService } from './api-keys.service';
import { MachineController } from './machine.controller';
import { ObservabilityService } from '../observability/observability.service';

describe('Project API keys', () => {
  const db = new PrismaClient();
  const chainId = 'keys-' + randomUUID();
  const registryPath = 'gno.land/r/test/registry';
  const identity = { address: 'owner', chainId };
  const service = new ApiKeysService(db as unknown as PrismaService, new ConfigService({ GNO_CHAIN_ID: chainId, REGISTRY_PATH: registryPath }));
  let projectId: string;

  beforeAll(async () => {
    projectId = (await db.project.create({ data: { chainId, registryPath, onchainId: '1', name: 'Keys', ownerAddress: identity.address } })).id;
  });
  afterAll(async () => {
    await db.projectApiKey.deleteMany({ where: { project: { chainId } } });
    await db.project.deleteMany({ where: { chainId } });
    await db.$disconnect();
  });

  it('stores a digest only, scopes machine calls and revokes immediately', async () => {
    await expect(service.create({ ...identity, address: 'other' }, projectId, 'Key', 1)).rejects.toMatchObject({ status: 404 });
    const created = await service.create(identity, projectId, 'Integration', 30);
    expect(created.token).toMatch(/^rbk_[A-Za-z0-9_-]{43}$/);
    const stored = await db.projectApiKey.findUniqueOrThrow({ where: { id: created.key.id } });
    expect(stored.tokenHash).toHaveLength(64);
    expect(stored.tokenHash).not.toBe(created.token);
    expect(JSON.stringify(await service.list(identity, projectId))).not.toContain(stored.tokenHash);
    const events = jest.fn().mockResolvedValue({ items: [] });
    const controller = new MachineController(service, { events } as unknown as ObservabilityService);
    await controller.events(created.token, {});
    expect(events).toHaveBeenCalledWith(identity, { limit: 25 }, projectId);
    await expect(controller.events(created.token, { projectId: randomUUID() })).rejects.toMatchObject({ status: 400 });
    await db.project.update({ where: { id: projectId }, data: { ownerAddress: 'other' } });
    await expect(service.authenticate(created.token)).rejects.toMatchObject({ status: 401 });
    await db.project.update({ where: { id: projectId }, data: { ownerAddress: identity.address } });
    await service.revoke(identity, projectId, created.key.id);
    await expect(service.authenticate(created.token)).rejects.toMatchObject({ status: 401 });
  });
});
