import { Provider } from '@nestjs/common';
import { ethers } from 'ethers';
import { AppConfigService } from 'src/config/app/config.service';

export const JsonRpcProvider: Provider = {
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
};
