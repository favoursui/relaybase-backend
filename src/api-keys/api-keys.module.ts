import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { ObservabilityModule } from '../observability/observability.module';
import { ApiKeysController } from './api-keys.controller';
import { ApiKeysService } from './api-keys.service';
import { MachineController } from './machine.controller';

@Module({
  imports: [AuthModule, DatabaseModule, ObservabilityModule],
  controllers: [ApiKeysController, MachineController],
  providers: [ApiKeysService],
})
export class ApiKeysModule {}
