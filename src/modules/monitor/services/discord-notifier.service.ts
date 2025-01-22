import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../../config/app/config.service';
import { Job } from '../../blockchain/interfaces/job.interface';
import { BlockData } from '../interfaces/block-data.interface';

@Injectable()
export class DiscordNotifierService {
  private readonly logger = new Logger(DiscordNotifierService.name);
  private readonly webhookUrl: string;
  private readonly CONSECUTIVE_BLOCKS_THRESHOLD = 1000;
  private notifiedJobs = new Set<string>();

  constructor(private readonly configService: AppConfigService) {
    this.webhookUrl = this.configService.discordWebhookUrl;
  }

  async notifyNewBlock(block: BlockData): Promise<void> {
    // Only log block processing, don't send notification
    this.logger.debug(`Processing block ${block.number}`);

    const embed = {
      title: `🆕 New Block #${block.number}`,
      color: 3447003, // Blue
      fields: [
        {
          name: 'Hash',
          value: block.hash,
        },
        {
          name: 'Timestamp',
          value: new Date(block.timestamp * 1000).toISOString(),
        },
        {
          name: 'Transactions',
          value: `${block.transactions.length} transactions`,
        },
      ],
      timestamp: new Date().toISOString(),
    };

    await this.sendDiscordMessage({ embeds: [embed] });
  }

  async notifyInactiveJob(job: Job, currentBlock: number): Promise<void> {
    const blocksSinceLastWork = currentBlock - job.blockNumber;

    // Only notify if we haven't already and blocks exceed threshold
    if (
      blocksSinceLastWork >= this.CONSECUTIVE_BLOCKS_THRESHOLD &&
      !this.notifiedJobs.has(job.id)
    ) {
      try {
        const embed = {
          title: `🚨 Inactive Job Alert`,
          color: 15158332, // Red
          fields: [
            {
              name: 'Job ID',
              value: job.id,
            },
            {
              name: 'Blocks Without Work',
              value: `${blocksSinceLastWork} blocks`,
            },
            {
              name: 'Last Worked At',
              value: `Block ${job.blockNumber}`,
            },
          ],
          timestamp: new Date().toISOString(),
        };

        await this.sendDiscordMessage({ embeds: [embed] });
        this.notifiedJobs.add(job.id);
      } catch (error) {
        this.logger.error('Failed to send inactive job alert:', error);
      }
    }
  }

  // Reset notification status when job becomes active
  resetJobNotification(jobId: string): void {
    this.notifiedJobs.delete(jobId);
  }

  private async sendDiscordMessage(payload: any): Promise<void> {
    if (!this.webhookUrl) {
      this.logger.warn('Discord webhook URL not configured');
      return;
    }

    const response = await fetch(this.webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Discord API responded with status ${response.status}`);
    }
  }
}
