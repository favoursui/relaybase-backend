import { Module } from '@nestjs/common';
import { WebhookCryptoService } from './webhook-crypto.service';
import { WebhookTransportService } from './webhook-transport.service';

@Module({
  providers: [WebhookCryptoService, WebhookTransportService],
  exports: [WebhookCryptoService, WebhookTransportService],
})
export class WebhooksModule {}
