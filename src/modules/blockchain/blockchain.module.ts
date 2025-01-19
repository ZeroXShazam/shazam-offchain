import { Module } from '@nestjs/common';
import { RpcService } from './rpc/rpc.service';

@Module({
  providers: [RpcService],
})
export class BlockchainModule {}
