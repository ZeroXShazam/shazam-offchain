import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';
import { ethers } from 'ethers';
import { BlockchainErrors } from '../../blockchain/constants/errors.constant';

@Injectable()
export class BlockMonitorService implements OnModuleInit {
  private readonly logger = new Logger(BlockMonitorService.name);
  private maxInitialBlocks: number;
  private maxRegularBlocks: number;
  constructor(
    private readonly blockchainService: BlockchainService,
    private readonly discordNotifier: DiscordNotifierService,
    private readonly configService: AppConfigService,
  ) {
    this.maxInitialBlocks = this.configService.monitorConfig.maxInitialBlocks;
    this.maxRegularBlocks = this.configService.monitorConfig.maxRegularBlocks;
  }

  async onModuleInit() {
    await this.startMonitoring();
  }

  async startMonitoring() {
    try {
      const blocksBehind = await this.monitor();
      this.logger.warn(
        `Waiting ${this.maxInitialBlocks - blocksBehind} blocks to start monitoring again`,
      );
      setTimeout(
        () => {
          this.startMonitoring();
        },
        (this.maxInitialBlocks - blocksBehind) * 12000,
      );
    } catch (error) {
      this.logger.error('Error starting monitoring:', error);
      throw new Error(BlockchainErrors.JOB_PROCESSING_FAILED);
    }
  }

  async monitor() {
    try {
      const iJobs = await this.blockchainService.getSequencerJobs();
      const recentEvents = await this.blockchainService.getRecentEvents(iJobs);
      await this.checkIfJobsIsActive(recentEvents);
      const currentBlock = await this.blockchainService.getCurrentBlockNumber();
      const lastRecentBlock = Object.values(recentEvents).reduce(
        (max, events) => {
          return Math.max(
            max,
            events.length > 0 ? events[events.length - 1].blockNumber : 0,
          );
        },
        0,
      );
      return lastRecentBlock
        ? currentBlock - lastRecentBlock
        : this.maxRegularBlocks;
    } catch (error) {
      this.logger.error('Error starting monitoring:', error);
      throw new Error(BlockchainErrors.JOB_PROCESSING_FAILED);
    }
  }
  async checkIfJobsIsActive(recentEvents: Record<string, ethers.Log[]>) {
    const currentBlock = await this.blockchainService.getCurrentBlockNumber();
    for (const [jobAddress, events] of Object.entries(recentEvents)) {
      if (events.length === 0) {
        this.logger.warn(`Job ${jobAddress} is inactive`);
        await this.discordNotifier.notifyInactiveJob(jobAddress, currentBlock);
      }
    }
  }
  async getRecentEvents() {
    const iJobs = await this.blockchainService.getSequencerJobs();
    const recentEvents = await this.blockchainService.getRecentEvents(iJobs);
    return recentEvents;
  }
}
