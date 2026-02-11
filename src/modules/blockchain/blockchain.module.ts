import { Module } from '@nestjs/common';
import { AppConfigModule } from 'src/config/app/config.module';
import { BlockchainService } from './services/blockchain.service';
import { JsonRpcProvider } from 'src/providers/json-rpc.provider';
import { RpcService } from './services/rpc.service';

@Module({
  providers: [BlockchainService, RpcService],
  imports: [AppConfigModule, JsonRpcProvider],
  exports: [BlockchainService],
})
export class BlockchainModule {}
