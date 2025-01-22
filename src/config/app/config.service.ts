import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AppConfigService {
  constructor(private configService: ConfigService) {}

  get port(): number {
    return this.configService.get('port');
  }

  get swagger() {
    return {
      path: this.configService.get('swagger.path'),
      title: this.configService.get('swagger.title'),
      description: this.configService.get('swagger.description'),
      version: this.configService.get('swagger.version'),
    };
  }

  get discordWebhookUrl(): string {
    return this.configService.get('discord.webhookUrl');
  }
  get ethereumRpcUrl(): string {
    return this.configService.get('rpc.ethereum');
  }
  get sequencerAddress(): string {
    return this.configService.get('sequencer.address');
  }
  get redisConfig(): { url: string; ttl: number; db: number } {
    return {
      url: this.configService.get('redis.url'),
      ttl: this.configService.get('redis.ttl'),
      db: this.configService.get('redis.db'),
    };
  }
}
