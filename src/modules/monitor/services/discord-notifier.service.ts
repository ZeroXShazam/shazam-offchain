import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../../config/app/config.service';
import { BlockData } from '../interfaces/block-data.interface';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';

@Injectable()
export class DiscordNotifierService {
  private readonly logger = new Logger(DiscordNotifierService.name);
  private readonly webhookUrl: string;

  constructor(private readonly configService: AppConfigService) {
    this.webhookUrl = this.configService.discordWebhookUrl;
  }

  async notifyNewBlock(block: BlockData): Promise<void> {
    try {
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
    } catch (error) {
      this.logger.error('Failed to send block notification to Discord:', error);
      throw error;
    }
  }

  async notifyJobUpdate(job: Job): Promise<void> {
    try {
      const statusEmoji = this.getStatusEmoji(job.status);
      const statusColor = this.getStatusColor(job.status);

      const embed = {
        title: `${statusEmoji} Job Update: ${job.id}`,
        color: statusColor,
        fields: [
          {
            name: 'Status',
            value: job.status,
          },
          {
            name: 'Block Number',
            value: job.blockNumber.toString(),
          },
          {
            name: 'Updated At',
            value: job.updatedAt.toISOString(),
          },
        ],
        timestamp: new Date().toISOString(),
      };

      if (job.error) {
        embed.fields.push({
          name: 'Error',
          value: job.error,
        });
      }

      await this.sendDiscordMessage({ embeds: [embed] });
    } catch (error) {
      this.logger.error('Failed to send job notification to Discord:', error);
    }
  }

  private async sendDiscordMessage(payload: any): Promise<void> {
    if (!this.webhookUrl) {
      this.logger.warn('Discord webhook URL not configured');
      return;
    }

    try {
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
    } catch (error) {
      this.logger.error('Failed to send Discord message:', error);
      throw error;
    }
  }

  private getStatusEmoji(status: JobStatus): string {
    switch (status) {
      case JobStatus.COMPLETED:
        return '✅';
      case JobStatus.FAILED:
        return '❌';
      case JobStatus.PENDING:
        return '⏳';
      default:
        return '❓';
    }
  }

  private getStatusColor(status: JobStatus): number {
    switch (status) {
      case JobStatus.COMPLETED:
        return 3066993; // Green
      case JobStatus.FAILED:
        return 15158332; // Red
      case JobStatus.PENDING:
        return 15844367; // Yellow
      default:
        return 9807270; // Grey
    }
  }
}
