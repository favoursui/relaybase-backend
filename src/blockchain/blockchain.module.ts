import { Module } from '@nestjs/common';
import { GnoRpcService } from './gno-rpc.service';

@Module({ providers: [GnoRpcService], exports: [GnoRpcService] })
export class BlockchainModule {}
