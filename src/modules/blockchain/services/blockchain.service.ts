import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ethers } from 'ethers';
import { SEQUENCER_ABI } from '../constants/sequencer.abi';
import { ISequencer } from '../interfaces/sequencer.interface';
import { AppConfigService } from '../../../config/app/config.service';
import { BlockchainErrors } from '../constants/errors.constant';
import { RpcService } from './rpc.service';

@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);
  private sequencer: ethers.Contract & ISequencer;
  private batchSize: number;

  constructor(
    private readonly configService: AppConfigService,
    private readonly rpcService: RpcService,
  ) {
    this.batchSize = this.configService.monitorConfig.batchSize;
  }

  async onModuleInit() {
    try {
      await this.initializeContract();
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

  async getNetworks(): Promise<string[]> {
    try {
      const networkCount = await this.sequencer.numNetworks();
      const count = Number(networkCount);
      const networks: string[] = [];
      for (let i = 0; i < count; i += this.batchSize) {
        const batchSize = Math.min(this.batchSize, count - i);
        const batchRequests = Array.from(
          { length: batchSize },
          (_, index) => () => this.sequencer.networkAt(i + index),
        );
        const batchResults = await this.rpcService.batchRequest(batchRequests);
        networks.push(...batchResults);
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

  async getSequencerJobs(): Promise<string[]> {
    try {
      if (!this.sequencer) {
        throw new Error('Sequencer contract not initialized');
      }
      const jobCount = await this.sequencer.numJobs();
      return await Promise.all(
        Array.from({ length: Number(jobCount) }, (_, index) =>
          this.sequencer.jobAt(index),
        ),
      );
    } catch (error) {
      this.logger.error('Error fetching sequencer jobs:', error);
      throw new Error(BlockchainErrors.JOB_NOT_FOUND);
    }
  }
  async getRecentEvents(iJobs: string[]) {
    try {
      const currentBlock = await this.getCurrentBlockNumber();
      const logsArrays = await this.rpcService.batchRequest(
        iJobs.map((job) => async () => {
          const filter = {
            address: job,
            fromBlock:
              currentBlock - this.configService.monitorConfig.maxInitialBlocks,
            toBlock: 'latest',
          };
          return this.rpcService.getLogs(filter);
        }),
      );

      return iJobs.reduce(
        (acc, address, index) => {
          acc[address] = logsArrays[index];
          return acc;
        },
        {} as Record<string, ethers.Log[]>,
      );
    } catch (error) {
      this.logger.error('Failed to get recent events:', error);
      throw new Error(BlockchainErrors.JOB_NOT_FOUND);
    }
  }
}
