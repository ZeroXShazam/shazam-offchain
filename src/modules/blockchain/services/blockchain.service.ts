import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ethers } from 'ethers';
import { RpcService } from '../rpc/rpc.service';
import { JobDto } from '../dto/job.dto';
import { SEQUENCER_ABI } from '../constants/sequencer.abi';
import { ISequencer } from '../interfaces/sequencer.interface';
import { AppConfigService } from '../../../config/app/config.service';

@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);
  private sequencer: ethers.Contract & ISequencer;

  constructor(
    private readonly provider: ethers.JsonRpcProvider,
    private readonly configService: AppConfigService,
    private readonly rpcService: RpcService,
  ) {}

  async onModuleInit() {
    try {
      await this.initializeContract();
      await this.validateConnection();
      this.logger.log('BlockchainService initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize BlockchainService', error);
      throw error;
    }
  }

  private async initializeContract() {
    const sequencerAddress = this.configService.sequencerAddress;
    if (!sequencerAddress) {
      throw new Error('Sequencer address not configured');
    }

    this.sequencer = new ethers.Contract(
      sequencerAddress,
      SEQUENCER_ABI,
      this.provider,
    ) as ethers.Contract & ISequencer;
  }

  private async validateConnection() {
    const blockNumber = await this.rpcService.getBlockNumber();
    const network = await this.rpcService.getNetwork();
    const jobCount = await this.getJobCount();

    this.logger.error(
      `Connected to network ${network.name} at block ${blockNumber}`,
    );
    this.logger.error(`Found ${jobCount} jobs in Sequencer`);
  }

  async getJobCount(): Promise<number> {
    try {
      const count = await this.sequencer.numJobs();
      return Number(count);
    } catch (error) {
      this.logger.error('Failed to get job count', error);
      throw error;
    }
  }

  async getJob(index: number): Promise<JobDto> {
    try {
      const jobAddress = await this.sequencer.jobAt(index);
      const exists = await this.sequencer.hasJob(jobAddress);

      return {
        address: jobAddress,
        canWork: false,
        exists,
      };
    } catch (error) {
      this.logger.error(`Failed to get job at index ${index}`, error);
      throw error;
    }
  }

  async getWorkableJobs(network: string): Promise<JobDto[]> {
    try {
      const jobs = await this.sequencer.getNextJobs(network);
      return jobs
        .filter((job) => this.isValidJobData(job))
        .map((job) => ({
          address: job.job,
          canWork: job.canWork ?? false,
          args: job.args ?? '0x',
          exists: true,
        }));
    } catch (error) {
      this.logger.error(`workableJobs: ${error.message}`);
      throw error;
    }
  }

  private isValidJobData(job: any): boolean {
    if (!job || typeof job !== 'object') {
      return false;
    }
    if (typeof job.job !== 'string') {
      return false;
    }
    if ('canWork' in job && typeof job.canWork !== 'boolean') {
      return false;
    }
    if ('args' in job && typeof job.args !== 'string') {
      return false;
    }
    return true;
  }

  async getNetworks(): Promise<string[]> {
    try {
      const count = await this.sequencer.numNetworks();
      const requests = Array.from(
        { length: Number(count) },
        (_, i) => () => this.sequencer.networkAt(i),
      );

      return await this.rpcService.batchRequest(requests);
    } catch (error) {
      this.logger.error('Failed to get networks', error);
      throw error;
    }
  }
}
