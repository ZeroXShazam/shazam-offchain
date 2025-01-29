import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Inject } from '@nestjs/common';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';

@Injectable()
export class JobTrackerService implements OnModuleInit {
  private readonly logger = new Logger(JobTrackerService.name);
  private jobPrefix: string;
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly blockchainService: BlockchainService,
    private readonly discordNotifier: DiscordNotifierService,
    private readonly configService: AppConfigService,
  ) {
    this.jobPrefix = this.configService.monitorConfig.cacheKeys.jobPrefix;
  }

  async onModuleInit() {
    await this.initializeJobs();
  }

  private async initializeJobs() {
    try {
      const jobs = await this.blockchainService.getSequencerJobs();
      for (const job of jobs) {
        await this.createJob({
          id: job.id.toString(),
          status: JobStatus.PENDING,
          blockNumber: job.blockNumber,
          metadata: job,
        });
      }
      this.logger.log(`Initialized ${jobs.length} jobs from sequencer`);
    } catch (error) {
      this.logger.error('Failed to initialize jobs:', error);
    }
  }

  async createJob(jobData: Partial<Job>): Promise<Job> {
    const job: Job = {
      id: jobData.id || `job_${Date.now()}`,
      status: JobStatus.PENDING,
      blockNumber: jobData.blockNumber,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: jobData.metadata,
      ...jobData,
    };

    await this.cacheManager.set(`${this.jobPrefix}${job.id}`, job);
    return job;
  }

  async updateJobStatus(
    jobId: string,
    status: JobStatus,
    error?: string,
  ): Promise<Job> {
    const job = await this.getJob(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const updatedJob: Job = {
      ...job,
      status,
      error,
      updatedAt: new Date(),
    };

    await this.cacheManager.set(`${this.jobPrefix}${jobId}`, updatedJob);

    const currentBlock = await this.blockchainService.getCurrentBlockNumber();
    // Notify Discord about job status update
    await this.discordNotifier.notifyInactiveJob(updatedJob, currentBlock);

    return updatedJob;
  }

  async getJob(jobId: string): Promise<Job | null> {
    return this.cacheManager.get<Job>(`${this.jobPrefix}${jobId}`);
  }

  async getRecentJobs(limit: number = 10): Promise<Job[]> {
    const jobs = await this.cacheManager.mget<Job>(
      Array.from({ length: limit }, (_, i) => `${this.jobPrefix}${i}`),
    );
    return jobs;
  }
}
