import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Inject } from '@nestjs/common';
import { BlockData } from '../interfaces/block-data.interface';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';

@Injectable()
export class BlockMonitorService implements OnModuleInit {
  private readonly logger = new Logger(BlockMonitorService.name);
  private isMonitoring = false;
  private lastProcessedBlock: number | null = null;
  private blockPrefix: string;
  private maxInitialBlocks: number;

  constructor(
    private readonly blockchainService: BlockchainService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly discordNotifier: DiscordNotifierService,
    private readonly configService: AppConfigService,
  ) {
    this.blockPrefix = this.configService.monitorConfig.cacheKeys.blockPrefix;
    this.maxInitialBlocks = this.configService.monitorConfig.maxInitialBlocks;
  }

  async onModuleInit() {
    await this.startMonitoring();
  }

  async startMonitoring() {
    if (!this.lastProcessedBlock) {
      const currentBlock = await this.blockchainService.getCurrentBlockNumber();
      this.lastProcessedBlock = currentBlock - this.maxInitialBlocks; // Start from 10 blocks behind
      this.logger.log(`Starting monitor from block ${this.lastProcessedBlock}`);
    }

    await this.monitorBlocks();
  }

  @Interval(5000) // Run every 5 seconds instead of 15
  async monitorBlocks() {
    if (this.isMonitoring) {
      return;
    }

    try {
      this.isMonitoring = true;
      const currentBlock = await this.blockchainService.getCurrentBlockNumber();

      if (currentBlock > this.lastProcessedBlock) {
        await this.processNewBlocks(this.lastProcessedBlock + 1, currentBlock);
        this.lastProcessedBlock = currentBlock;
        this.logger.log(`Processed blocks up to ${currentBlock}`);
      }
    } catch (error) {
      this.logger.error('Error monitoring blocks:', error);
    } finally {
      this.isMonitoring = false;
    }
  }

  private async processNewBlocks(fromBlock: number, toBlock: number) {
    for (let blockNumber = fromBlock; blockNumber <= toBlock; blockNumber++) {
      try {
        const block = await this.blockchainService.getBlock(blockNumber);
        const blockData: BlockData = {
          number: block.number,
          hash: block.hash,
          timestamp: Number(block.timestamp),
          transactions: block.transactions as string[],
        };

        const cacheKey = `${this.blockPrefix}${blockNumber}`;
        await this.cacheManager.set(cacheKey, [JSON.stringify(blockData)]);

        // Notify Discord about new block
        await this.discordNotifier.notifyNewBlock(blockData);

        this.logger.debug(`Cached block ${blockNumber}`);
      } catch (error) {
        this.logger.error(`Failed to process block ${blockNumber}:`, error);
      }
    }
  }

  async getRecentBlocks(count: number = 10): Promise<BlockData[]> {
    if (!this.lastProcessedBlock) {
      this.logger.warn('No blocks have been processed yet');
      return [];
    }

    const blocks: BlockData[] = [];
    for (let i = 0; i < count; i++) {
      const blockNumber = this.lastProcessedBlock - i;
      if (blockNumber < 0) break;

      try {
        const cacheKey = `${this.blockPrefix}${blockNumber}`;
        const cachedData = await this.cacheManager.get<string>(cacheKey);

        if (cachedData) {
          try {
            const blockData = JSON.parse(cachedData);
            blocks.push(blockData);
            this.logger.debug(
              `Found and parsed block ${blockNumber} from cache`,
            );
          } catch (parseError) {
            this.logger.error(
              `Error parsing cached block ${blockNumber}:`,
              parseError,
            );
          }
        } else {
          this.logger.debug(`Block ${blockNumber} not found in cache`);
        }
      } catch (error) {
        this.logger.error(
          `Error retrieving block ${blockNumber} from cache:`,
          error,
        );
      }
    }

    this.logger.debug(`Retrieved ${blocks.length} blocks from cache`);
    return blocks;
  }
}
