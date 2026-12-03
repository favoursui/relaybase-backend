import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../app.module';
import { fixture } from '../auth/wallet-fixture';
import { configureApp } from '../configure-app';
import { PrismaService } from '../database/prisma.service';

describe('Project and monitor projections', () => {
  let app: INestApplication;
  let db: PrismaService;
  const owner = fixture().address;
  const stranger = fixture().address;
  const token = randomBytes(32).toString('base64url');
  const otherToken = randomBytes(32).toString('base64url');
  const registryPath = 'gno.land/r/test/relaybase/' + randomUUID();
  const projectId = randomUUID();
  const monitorId = randomUUID();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
    const chainId = app.get(ConfigService).getOrThrow<string>('GNO_CHAIN_ID');
    await db.authSession.createMany({ data: [
      { tokenHash: createHash('sha256').update(token).digest('hex'), address: owner, chainId, expiresAt: new Date(Date.now() + 60_000) },
      { tokenHash: createHash('sha256').update(otherToken).digest('hex'), address: stranger, chainId, expiresAt: new Date(Date.now() + 60_000) },
    ] });
    await db.project.createMany({ data: [
      { id: projectId, chainId, registryPath, onchainId: '1', ownerAddress: owner, name: 'Owner project' },
      { chainId, registryPath, onchainId: '2', ownerAddress: owner, name: 'Second project' },
      { chainId, registryPath, onchainId: '3', ownerAddress: stranger, name: 'Other project' },
      { chainId: chainId + '-other', registryPath, onchainId: '1', ownerAddress: owner, name: 'Wrong chain' },
    ] });
    await db.monitor.create({ data: { id: monitorId, projectId, onchainId: '1', realmPath: 'gno.land/r/test/demo', eventType: 'Demo', version: 1, status: 'ACTIVE' } });
    await db.webhookEndpoint.create({ data: { monitorId, urlCiphertext: 'private-url', secretCiphertext: 'private-secret', keyVersion: 1 } });
  });

  afterAll(async () => {
    if (db) {
      await db.webhookEndpoint.deleteMany({ where: { monitor: { project: { registryPath } } } });
      await db.monitor.deleteMany({ where: { project: { registryPath } } });
      await db.project.deleteMany({ where: { registryPath } });
      await db.authSession.deleteMany({ where: { address: { in: [owner, stranger] } } });
    }
    await app?.close();
  });

  it('requires a session and scopes results by wallet and chain', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/v1/projects').expect(401);
    const { body } = await http.get('/api/v1/projects?limit=1').set('Authorization', 'Bearer ' + token).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.nextCursor).toEqual(body.items[0].id);
    const next = await http.get('/api/v1/projects?limit=1&cursor=' + body.nextCursor).set('Authorization', 'Bearer ' + token).expect(200);
    expect(next.body.items).toHaveLength(1);
    expect(next.body.items[0].id).not.toBe(body.items[0].id);
    expect(next.body.nextCursor).toBeNull();
    await http.get('/api/v1/projects?limit=101').set('Authorization', 'Bearer ' + token).expect(400);
  });

  it('never exposes endpoint secrets and denies access to another wallet', async () => {
    const http = request(app.getHttpServer());
    const path = '/api/v1/projects/' + projectId;
    await http.get(path).set('Authorization', 'Bearer ' + otherToken).expect(404);
    await http.get(path + '/monitors').set('Authorization', 'Bearer ' + otherToken).expect(404);
    await http.get(path + '/monitors/' + monitorId).set('Authorization', 'Bearer ' + otherToken).expect(404);
    const { body } = await http.get(path + '/monitors').set('Authorization', 'Bearer ' + token).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe(monitorId);
    expect(JSON.stringify(body)).not.toContain('private-');
    expect(body.items[0]).not.toHaveProperty('endpoint');
  });
});
