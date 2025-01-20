import { Module } from '@nestjs/common';
import { RpcService } from './rpc/rpc.service';
import { JsonRpcProvider } from 'src/providers/json-rpc.provider';
import { AppConfigModule } from 'src/config/app/config.module';
import { AppConfigService } from 'src/config/app/config.service';

@Module({
  providers: [RpcService, JsonRpcProvider, AppConfigService],
  imports: [AppConfigModule],
})
export class BlockchainModule {}
