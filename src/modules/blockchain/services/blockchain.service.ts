import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ethers } from 'ethers';
import { JobDto } from '../dto/job.dto';
import { SEQUENCER_ABI } from '../constants/sequencer.abi';
import { ISequencer } from '../interfaces/sequencer.interface';
import { AppConfigService } from '../../../config/app/config.service';
import { BlockchainErrors } from '../constants/errors.constant';
import { RpcService } from './rpc.service';

@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);
  private sequencer: ethers.Contract & ISequencer;
  private lastProcessedBlock: number | null = null;
  private maxInitialBlocks: number;
  private maxRegularBlocks: number;
  private batchSize: number;
  private iJobs: Set<string> = new Set<string>();

  constructor(
    private readonly configService: AppConfigService,
    private readonly rpcService: RpcService,
  ) {
    this.maxInitialBlocks = this.configService.monitorConfig.maxInitialBlocks;
    this.maxRegularBlocks = this.configService.monitorConfig.maxRegularBlocks;
    this.batchSize = this.configService.monitorConfig.batchSize;
  }

  async onModuleInit() {
    try {
      await this.initializeContract();
      await this.bootstrapJobTracking();
      this.logger.log('BlockchainService initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize BlockchainService:', error);
      throw error;
    }
  }

  private async initializeContract() {
    const sequencerAddress = this.configService.sequencerAddress;
    if (!sequencerAddress) {
      throw new Error(BlockchainErrors.SEQUENCER_ADDRESS_NOT_CONFIGURED);
    }

    try {
      this.sequencer = await this.rpcService.initializeContract(
        sequencerAddress,
        new ethers.Interface(SEQUENCER_ABI),
      );
    } catch (error) {
      this.logger.error('Error initializing sequencer contract:', error);
      throw new Error(BlockchainErrors.CONTRACT_NOT_INITIALIZED);
    }
  }

  private async bootstrapJobTracking() {
    try {
      this.logger.log('Job tracking bootstrap completed');
    } catch (error) {
      this.logger.error('Failed to bootstrap job tracking:', error);
      throw error;
    }
  }

  async updateJobTracking() {
    if (!this.lastProcessedBlock) {
      throw new Error('Job tracking not initialized');
    }

    try {
      const currentBlock = await this.getCurrentBlockNumber();
      if (currentBlock <= this.lastProcessedBlock) {
        return; // No new blocks to process
      }

      const blocksToProcess = currentBlock - this.lastProcessedBlock;
      if (blocksToProcess > this.maxRegularBlocks) {
        this.logger.warn(`Large block gap detected: ${blocksToProcess} blocks`);
      }

      // Process blocks in smaller chunks
      let fromBlock = this.lastProcessedBlock + 1;
      while (fromBlock < currentBlock) {
        const toBlock = Math.min(
          fromBlock + this.maxRegularBlocks - 1,
          currentBlock,
        );
        await this.processBlockRange(fromBlock, toBlock);
        fromBlock = toBlock + 1;
      }

      this.lastProcessedBlock = currentBlock;
    } catch (error) {
      this.logger.error('Error updating job tracking:', error);
      throw error;
    }
  }

  private async processBlockRange(fromBlock: number, toBlock: number) {
    this.logger.log(`Processing blocks from ${fromBlock} to ${toBlock}`);

    try {
      // Get jobs for each network in the block range
      const networks = await this.getNetworks();
      this.logger.log(`Found ${networks.length} networks`);
      for (const network of networks) {
        const jobs = await this.getWorkableJobs(network);
        this.logger.log(
          `Found ${jobs.length} workable jobs for network ${network}`,
        );

        // Process each job
        for (const job of jobs) {
          await this.processJob(job, network);
        }
      }
    } catch (error) {
      this.logger.error(
        `Error processing block range ${fromBlock}-${toBlock}:`,
        error,
      );
      throw error;
    }
  }

  private async processJob(job: JobDto, network: string) {
    try {
      const canWork = await this.sequencer.hasJob(job.address);
      if (canWork) {
        this.logger.log(
          `Found workable job ${job.address} on network ${network}`,
        );
        // Emit event or store job status
      }
    } catch (error) {
      this.logger.error(
        `Error processing job ${job.address} on network ${network}:`,
        error,
      );
    }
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

  async getWorkableJobs(network: string) {
    try {
      // Get jobs one network at a time to avoid batch issues
      const jobsCount = await this.sequencer.numJobs();
      const jobs: JobDto[] = [];
      for (let i = 0; i < jobsCount; i++) {
        const job = await this.sequencer.jobAt(i);
        const canWork = await this.sequencer.hasJob(job);
        if (canWork) {
          jobs.push({
            address: job,
            canWork,
            exists: true,
          });
        }
      }

      return jobs;
    } catch (error) {
      this.logger.error(
        `Failed to get workable jobs for network ${network}:`,
        error,
      );
      throw new Error(BlockchainErrors.JOB_NOT_FOUND);
    }
  }

  async getNetworks(): Promise<string[]> {
    try {
      const networkCount = await this.sequencer.numNetworks();
      const count = Number(networkCount);
      const networks: string[] = [];
      // Process in batches of 3 (DRPC limitation)
      for (let i = 0; i < count; i += this.batchSize) {
        const batchSize = Math.min(this.batchSize, count - i);
        const batchRequests = Array.from(
          { length: batchSize },
          (_, index) => () => this.sequencer.networkAt(i + index),
        );

        const batchResults = await this.rpcService.batchRequest(batchRequests);
        networks.push(...batchResults);

        // Add delay between batches if there are more to process
        if (i + this.batchSize < count) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }

      return networks;
    } catch (error) {
      this.logger.error('Failed to get networks:', error);
      throw new Error(BlockchainErrors.NETWORK_NOT_SUPPORTED);
    }
  }

  async getCurrentBlockNumber(): Promise<number> {
    return await this.rpcService.getBlockNumber();
  }

  async getBlock(blockNumber: number): Promise<ethers.Block> {
    const block = await this.rpcService.getBlock(blockNumber);
    return block;
  }

  async getSequencerJobs(): Promise<Set<string>> {
    try {
      if (!this.sequencer) {
        throw new Error('Sequencer contract not initialized');
      }
      const jobCount = await this.sequencer.numJobs();

      for (let i = 0; i < jobCount; i++) {
        const jobAddress = await this.sequencer.jobAt(i);
        const jobStatus = await this.sequencer.hasJob(jobAddress);
        this.logger.log(`jobStatus: ${jobStatus}`);
        this.iJobs.add(jobAddress);
      }
      return this.iJobs;
    } catch (error) {
      this.logger.error('Error fetching sequencer jobs:', error);
      throw error;
    }
  }
  async getRecentEvents() {
    const currentBlock = await this.getCurrentBlockNumber();
    const logsArrays = await this.rpcService.batchRequest(
      Array.from(this.iJobs).map((job) => async () => {
        const filter = {
          address: job,
          fromBlock: currentBlock - this.maxRegularBlocks,
          toBlock: currentBlock,
        };
        return this.rpcService.getLogs(filter);
      }),
    );

    // Convert array of logs into object with address keys
    return Array.from(this.iJobs).reduce(
      (acc, address, index) => {
        acc[address] = logsArrays[index];
        return acc;
      },
      {} as Record<string, any[]>,
    );
  }
}
