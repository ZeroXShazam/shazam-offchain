import { Module } from '@nestjs/common';
import { BlockMonitorService } from './services/block-monitor.service';
import { MonitorController } from './controllers/monitor.controller';
import { CacheModule } from '@nestjs/cache-manager';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { ScheduleModule } from '@nestjs/schedule';
import KeyvRedis from '@keyv/redis';
import { AppConfigModule } from 'src/config/app/config.module';
import { AppConfigService } from 'src/config/app/config.service';
import { DiscordNotifierService } from './services/discord-notifier.service';

@Module({
  imports: [
    CacheModule.registerAsync({
      useFactory: async (appConfigService: AppConfigService) => {
        return {
          stores: [new KeyvRedis(appConfigService.redisConfig.url)],
        };
      },
      inject: [AppConfigService],
      imports: [AppConfigModule],
    }),
    ScheduleModule.forRoot(),
    BlockchainModule,
    AppConfigModule,
  ],
  controllers: [MonitorController],
  providers: [BlockMonitorService, DiscordNotifierService],
  exports: [DiscordNotifierService],
})
export class MonitorModule {}
