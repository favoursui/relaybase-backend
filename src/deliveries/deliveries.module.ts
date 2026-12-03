import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { RegistryModule } from '../registry/registry.module';
import { DeliveryRunnerService } from './delivery-runner.service';
import { DeliveryQueueService } from './delivery-queue.service';
import { DeliveryWorkerService } from './delivery-worker.service';
import { EventRouterService } from './event-router.service';

@Module({
  imports: [DatabaseModule, WebhooksModule, RegistryModule],
  providers: [DeliveryRunnerService, DeliveryQueueService, DeliveryWorkerService, EventRouterService],
  exports: [DeliveryQueueService, DeliveryWorkerService, EventRouterService],
})
export class DeliveriesModule {}
