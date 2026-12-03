import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { RegistryModule } from '../registry/registry.module';
import { ReplayController } from './replay.controller';
import { ReplayService } from './replay.service';

@Module({ imports: [AuthModule, DatabaseModule, RegistryModule], controllers: [ReplayController], providers: [ReplayService] })
export class ReplayModule {}
