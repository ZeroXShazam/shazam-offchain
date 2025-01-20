import { Injectable, Logger } from '@nestjs/common';
import { ethers } from 'ethers';

@Injectable()
export class RpcService {
  private readonly logger = new Logger(RpcService.name);
  constructor(private readonly provider: ethers.JsonRpcProvider) {}

  async batchRequest<T>(
    requests: (() => Promise<T>)[],
    batchSize = 5,
  ): Promise<T[]> {
    const results: T[] = [];

    for (let i = 0; i < requests.length; i += batchSize) {
      const batch = requests.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map((req) => req()));
      results.push(...batchResults);
    }

    return results;
  }

  async getBlockNumber(): Promise<number> {
    try {
      return await this.provider.getBlockNumber();
    } catch (error) {
      this.logger.error('Failed to get block number', error);
      throw error;
    }
  }

  async getNetwork(): Promise<ethers.Network> {
    try {
      return await this.provider.getNetwork();
    } catch (error) {
      this.logger.error('Failed to get network', error);
      throw error;
    }
  }
}
