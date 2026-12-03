import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { DatabaseModule } from '../database/database.module';
import { RegistryModule } from '../registry/registry.module';
import { DeliveriesModule } from '../deliveries/deliveries.module';
import { IndexerService } from './indexer.service';

@Module({ imports: [BlockchainModule, DatabaseModule, RegistryModule, DeliveriesModule], providers: [IndexerService], exports: [IndexerService] })
export class IndexerModule {}
