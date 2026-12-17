import { Injectable, Logger, OnApplicationBootstrap, BeforeApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RegistryService } from '../registry/registry.service';
import { DeliveryWorkerService } from './delivery-worker.service';
import { workerError } from '../database/worker-error';

@Injectable()
export class DeliveryRunnerService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(DeliveryRunnerService.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;

  constructor(private readonly config: ConfigService, private readonly worker: DeliveryWorkerService, private readonly registry: RegistryService) {}

  onApplicationBootstrap() {
    if (this.config.get<boolean>('DELIVERY_ENABLED')) this.schedule(0);
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number) {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.running = this.worker.runOnce(this.config.getOrThrow<string>('GNO_CHAIN_ID'), (check) => this.registry.verify(check))
        .then(() => undefined)
        .catch((error: unknown) => { this.logger.error('Delivery runner failed: ' + workerError(error)); })
        .finally(() => {
          this.running = undefined;
          this.schedule(this.config.getOrThrow<number>('DELIVERY_POLL_MS'));
        });
    }, delay);
  }
}
