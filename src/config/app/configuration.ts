import { ConfigModuleOptions } from '@nestjs/config';
import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  PORT: Joi.number().default(3000),
  NAME: Joi.string().default('Shazam Offchain'),
  DESCRIPTION: Joi.string().default('Shazam Offchain API'),
  VERSION: Joi.string().default('1.0.0'),
  SEQUENCER_ADDRESS: Joi.string().required(),
  DISCORD_WEBHOOK_URL: Joi.string().required(),
  SWAGGER_PATH: Joi.string().default('/api'),
  ETHEREUM_RPC_URL: Joi.string().required(),
  REDIS_URL: Joi.string().default('redis://127.0.0.1:6379'),
  REDIS_TTL: Joi.number().default(0),
  REDIS_DB: Joi.number().default(0),
  MAX_RETRIES: Joi.number().default(3),
  RETRY_DELAY: Joi.number().default(1000),
  MAX_INITIAL_BLOCKS: Joi.number().default(1000),
  MAX_REGULAR_BLOCKS: Joi.number().default(100),
  BATCH_SIZE: Joi.number().default(2),
  JOB_PREFIX: Joi.string().default('job:'),
  BLOCK_PREFIX: Joi.string().default('block:'),
  INACTIVE_THRESHOLD: Joi.number().default(1000),
});

export const configOptions: ConfigModuleOptions = {
  isGlobal: true,
  envFilePath: ['.env.development.local', '.env.production'],
  validationSchema: envValidationSchema,
  load: [
    () => ({
      port: parseInt(process.env.PORT, 10) || 3000,
      swagger: {
        path: process.env.SWAGGER_PATH || '/api',
        title: process.env.NAME || 'Shazam Offchain',
        description: process.env.DESCRIPTION || 'Shazam Offchain API',
        version: process.env.VERSION || '1.0.0',
      },
      discord: {
        webhookUrl: process.env.DISCORD_WEBHOOK_URL,
      },
      rpc: {
        url: process.env.ETHEREUM_RPC_URL,
        maxRetries: parseInt(process.env.MAX_RETRIES, 10) || 3,
        retryDelay: parseInt(process.env.RETRY_DELAY, 10) || 1000,
      },
      sequencer: {
        address: process.env.SEQUENCER_ADDRESS,
      },
      redis: {
        url: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
        ttl: process.env.REDIS_TTL || 0,
        db: process.env.REDIS_DB || 0,
      },
      monitor: {
        maxInitialBlocks: parseInt(process.env.MAX_INITIAL_BLOCKS, 10) || 1000,
        maxRegularBlocks: parseInt(process.env.MAX_REGULAR_BLOCKS, 10) || 100,
        batchSize: parseInt(process.env.BATCH_SIZE, 10) || 2,
        cacheKeys: {
          blockPrefix: 'block:',
          jobPrefix: 'job:',
        },
        inactiveThreshold: parseInt(process.env.INACTIVE_THRESHOLD, 10) || 1000,
      },
    }),
  ],
};
