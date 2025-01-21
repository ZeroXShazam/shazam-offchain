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
        ethereum: process.env.ETHEREUM_RPC_URL,
      },
      sequencer: {
        address: process.env.SEQUENCER_ADDRESS,
      },
      redis: {
        url: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
        ttl: process.env.REDIS_TTL || 0,
        db: process.env.REDIS_DB || 0,
      },
    }),
  ],
};
