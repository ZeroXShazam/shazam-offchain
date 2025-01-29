import { Injectable, Logger } from '@nestjs/common';
import { ethers } from 'ethers';
import { BlockchainErrors } from '../constants/errors.constant';
import { AppConfigService } from '../../../config/app/config.service';

@Injectable()
export class RpcService {
  private readonly logger = new Logger(RpcService.name);
  private readonly maxRetries: number;
  private readonly retryDelay: number;

  constructor(
    private readonly provider: ethers.JsonRpcProvider,
    private readonly configService: AppConfigService,
  ) {
    this.maxRetries = this.configService.rpcConfig.maxRetries;
    this.retryDelay = this.configService.rpcConfig.retryDelay;
  }

  async batchRequest<T>(requests: (() => Promise<T>)[]): Promise<T[]> {
    const results: T[] = [];
    for (const request of requests) {
      try {
        const result = await this.withRetry(request);
        results.push(result);
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (error) {
        this.logger.error('Request failed:', error);
        throw new Error(BlockchainErrors.RPC_REQUEST_FAILED);
      }
    }

    return results;
  }

  async getBlockNumber(): Promise<number> {
    return this.withRetry(async () => {
      const blockNumber = await this.provider.getBlockNumber();
      return Number(blockNumber);
    });
  }

  async getBlock(blockNumber: number) {
    return this.withRetry(async () => {
      return await this.provider.getBlock(blockNumber);
    });
  }
  async getNetwork() {
    return this.withRetry(async () => {
      return await this.provider.getNetwork();
    });
  }

  private async withRetry<T>(
    operation: () => Promise<T>,
    retries: number = this.maxRetries,
  ): Promise<T> {
    for (let i = 0; i < retries; i++) {
      try {
        return await operation();
      } catch (error) {
        if (i === retries - 1) throw error;
        this.logger.warn(`Attempt ${i + 1} failed, retrying...`);
        await new Promise((resolve) =>
          setTimeout(resolve, this.retryDelay * Math.pow(2, i)),
        );
      }
    }
    throw new Error(BlockchainErrors.RPC_REQUEST_FAILED);
  }
  async getLogs(filter: ethers.Filter) {
    return this.provider.getLogs(filter);
  }
  async initializeContract<T>(
    address: string,
    abi: ethers.Interface,
  ): Promise<ethers.Contract & T> {
    try {
      const contract = new ethers.Contract(
        address,
        abi,
        this.provider,
      ) as ethers.Contract & T;
      return contract;
    } catch (error) {
      this.logger.error('Error initializing contract:', error);
      throw error;
    }
  }
}
