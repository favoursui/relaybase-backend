import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { DatabaseModule } from '../database/database.module';
import { IndexerService } from './indexer.service';

@Module({ imports: [BlockchainModule, DatabaseModule], providers: [IndexerService], exports: [IndexerService] })
export class IndexerModule {}
