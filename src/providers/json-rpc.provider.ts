import { Module } from '@nestjs/common';
import { ethers } from 'ethers';
import { AppConfigModule } from 'src/config/app/config.module';
import { AppConfigService } from 'src/config/app/config.service';

@Module({
  providers: [
    {
      provide: ethers.JsonRpcProvider,
      useFactory: async (configService: AppConfigService) => {
        const ethereumRpcUrl = configService.ethereumRpcUrl;
        if (!ethereumRpcUrl) {
          throw new Error('Ethereum RPC URL not configured');
        }

        const provider = new ethers.JsonRpcProvider(ethereumRpcUrl);

        // Validate connection
        try {
          await provider.getNetwork();
        } catch (error) {
          throw new Error(
            `Failed to connect to Ethereum network: ${error.message}`,
          );
        }

        return provider;
      },
      inject: [AppConfigService],
    },
  ],
  exports: [ethers.JsonRpcProvider],
  imports: [AppConfigModule],
})
export class JsonRpcProvider {}
