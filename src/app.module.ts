import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppConfigModule } from './config/app/config.module';
import { BlockchainModule } from './modules/blockchain/blockchain.module';
import { MonitorModule } from './modules/monitor/monitor.module';

@Module({
  imports: [AppConfigModule, BlockchainModule, MonitorModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
