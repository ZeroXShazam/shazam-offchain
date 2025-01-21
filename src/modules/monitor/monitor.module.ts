import { Module } from '@nestjs/common';
import { MonitorService } from './services/monitor.service';
import { BlockMonitorService } from './services/block-monitor.service';
import { JobTrackerService } from './services/job-tracker.service';
import { MonitorController } from './controllers/monitor.controller';
import { CacheModule } from '@nestjs/cache-manager';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { ScheduleModule } from '@nestjs/schedule';
import KeyvRedis from '@keyv/redis';

@Module({
  imports: [
    CacheModule.registerAsync({
      useFactory: async () => {
        return {
          stores: [new KeyvRedis('redis://172.17.0.2:6379')],
        };
      },
    }),
    ScheduleModule.forRoot(),
    BlockchainModule,
  ],
  controllers: [MonitorController],
  providers: [MonitorService, BlockMonitorService, JobTrackerService],
  exports: [MonitorService],
})
export class MonitorModule {}
