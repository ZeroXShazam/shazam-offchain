import { Injectable, Logger } from '@nestjs/common';
import { BlockMonitorService } from './block-monitor.service';
import { JobTrackerService } from './job-tracker.service';
import { Job } from '../../blockchain/interfaces/job.interface';
import { BlockData } from '../interfaces/block-data.interface';

@Injectable()
export class MonitorService {
  private readonly logger = new Logger(MonitorService.name);

  constructor(
    private readonly blockMonitorService: BlockMonitorService,
    private readonly jobTrackerService: JobTrackerService,
  ) {}

  async getMonitoringStatus(): Promise<{
    recentBlocks: any;
    recentJobs: Job[];
  }> {
    const [recentBlocks, recentJobs] = await Promise.all([
      this.blockMonitorService.getRecentBlocks(),
      this.jobTrackerService.getRecentJobs(),
    ]);

    return {
      recentBlocks,
      recentJobs,
    };
  }

  // Add methods for Discord alert preparation
  async prepareDiscordAlert(
    blockData: BlockData,
    jobs: Job[],
  ): Promise<string> {
    return `Block ${blockData.number} processed with ${jobs.length} jobs`;
  }

  async getRecentBlocks(count: number): Promise<BlockData[]> {
    return this.blockMonitorService.getRecentBlocks(count);
  }

  async getRecentJobs(count: number): Promise<Job[]> {
    return this.jobTrackerService.getRecentJobs(count);
  }

  async getJob(jobId: string): Promise<Job | null> {
    return this.jobTrackerService.getJob(jobId);
  }
}
