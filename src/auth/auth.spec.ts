import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';
import { PrismaService } from '../database/prisma.service';
import { fixture } from './wallet-fixture';

describe('Wallet authentication', () => {
  let app: INestApplication;
  let db: PrismaService;
  const wallet = fixture();

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(PrismaService);
  });

  afterAll(async () => {
    if (db) {
      await db.authSession.deleteMany({ where: { address: wallet.address } });
      await db.authChallenge.deleteMany({ where: { address: wallet.address } });
    }
    await app?.close();
  });

  it('requires proof and consumes a challenge only once', async () => {
    const http = request(app.getHttpServer());
    await http.get('/api/v1/auth/me').expect(401);
    const { body: challenge } = await http.post('/api/v1/auth/challenge').send({ address: wallet.address }).expect(201);
    const proof = { challengeId: challenge.challengeId, publicKey: wallet.publicKey, signature: wallet.sign(challenge.chainId, challenge.message, app.get(ConfigService).getOrThrow<string>('AUTH_ORIGIN')) };
    const results = await Promise.all([http.post('/api/v1/auth/verify').send(proof), http.post('/api/v1/auth/verify').send(proof)]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 401]);
    const token = results.find((result) => result.status === 200)!.body.accessToken;
    await http.get('/api/v1/auth/me').set('Authorization', 'Bearer ' + token).expect(200).expect({ address: wallet.address, chainId: challenge.chainId });
    await http.post('/api/v1/auth/logout').set('Authorization', 'Bearer ' + token).expect(204);
    await http.get('/api/v1/auth/me').set('Authorization', 'Bearer ' + token).expect(401);
  });
});
