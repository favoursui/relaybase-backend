import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);
  app.use(helmet());
  app.enableCors({ origin: config.getOrThrow<string[]>('CORS_ORIGINS') });
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
}
