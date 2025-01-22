import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Inject } from '@nestjs/common';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { DiscordNotifierService } from './discord-notifier.service';
import { CACHE_KEYS } from '../constants/cache-keys.constants';

@Injectable()
export class JobTrackerService implements OnModuleInit {
  private readonly logger = new Logger(JobTrackerService.name);
  private jobCache: Map<string, Job> = new Map();

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly blockchainService: BlockchainService,
    private readonly discordNotifier: DiscordNotifierService,
  ) {}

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

    await this.cacheManager.set(`${CACHE_KEYS.JOB_PREFIX}${job.id}`, job);
    this.jobCache.set(job.id, job);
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

    await this.cacheManager.set(`${CACHE_KEYS.JOB_PREFIX}${jobId}`, updatedJob);

    // Notify Discord about job status update
    await this.discordNotifier.notifyJobUpdate(updatedJob);

    return updatedJob;
  }

  async getJob(jobId: string): Promise<Job | null> {
    return this.cacheManager.get<Job>(`${CACHE_KEYS.JOB_PREFIX}${jobId}`);
  }

  async getRecentJobs(limit: number = 10): Promise<Job[]> {
    const jobs = Array.from(this.jobCache.values());
    return jobs
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}
