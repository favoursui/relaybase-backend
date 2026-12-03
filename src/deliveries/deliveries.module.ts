import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { DeliveryQueueService } from './delivery-queue.service';
import { DeliveryWorkerService } from './delivery-worker.service';
import { EventRouterService } from './event-router.service';

@Module({
  imports: [DatabaseModule, WebhooksModule],
  providers: [DeliveryQueueService, DeliveryWorkerService, EventRouterService],
  exports: [DeliveryQueueService, DeliveryWorkerService, EventRouterService],
})
export class DeliveriesModule {}
