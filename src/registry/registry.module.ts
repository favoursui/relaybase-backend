import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { RegistryService } from './registry.service';

@Module({ imports: [BlockchainModule], providers: [RegistryService], exports: [RegistryService] })
export class RegistryModule {}
