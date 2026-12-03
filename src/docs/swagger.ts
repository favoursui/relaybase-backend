import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule } from '@nestjs/swagger';
import { openapi } from './openapi';

export function configureSwagger(app: INestApplication) {
  const config = app.get(ConfigService);
  // Keep interactive documentation private to development deployments.
  if (config.get<string>('NODE_ENV') === 'production' || !config.get<boolean>('API_DOCS_ENABLED')) return;
  SwaggerModule.setup('docs', app, openapi, {
    jsonDocumentUrl: 'docs/openapi.json',
    swaggerOptions: { persistAuthorization: false },
  });
}
