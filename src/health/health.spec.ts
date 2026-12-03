import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../configure-app';

describe('Health endpoint', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => { await app?.close(); });

  it('reports liveness', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      .expect({ status: 'ok', service: 'relaybase-backend' });
  });
  it('checks database readiness', async () => {
    await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200)
      .expect({ status: 'ready', database: 'ok' });
  });
});
