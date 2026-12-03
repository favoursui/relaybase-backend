import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { ObservabilityController } from './observability.controller';
import { ObservabilityService } from './observability.service';

@Module({ imports: [AuthModule, DatabaseModule], controllers: [ObservabilityController], providers: [ObservabilityService], exports: [ObservabilityService] })
export class ObservabilityModule {}
