import { Test, TestingModule } from '@nestjs/testing';
import { BlockMonitorService } from './block-monitor.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { BlockData } from '../interfaces/block-data.interface';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';

describe('BlockMonitorService', () => {
  let service: BlockMonitorService;
  let mockBlockchainService: jest.Mocked<BlockchainService>;
  let mockCacheManager: jest.Mocked<Cache>;
  let mockDiscordNotifier: jest.Mocked<DiscordNotifierService>;
  let mockConfigService: jest.Mocked<AppConfigService>;

  beforeEach(async () => {
    mockBlockchainService = {
      getCurrentBlockNumber: jest.fn(),
      getBlock: jest.fn(),
    } as any;

    mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    } as any;

    mockDiscordNotifier = {
      notifyNewBlock: jest.fn(),
    } as any;
    mockConfigService = {
      monitorConfig: {
        cacheKeys: {
          blockPrefix: 'block:',
        },
      },
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BlockMonitorService,
        {
          provide: BlockchainService,
          useValue: mockBlockchainService,
        },
        {
          provide: CACHE_MANAGER,
          useValue: mockCacheManager,
        },
        {
          provide: DiscordNotifierService,
          useValue: mockDiscordNotifier,
        },
        {
          provide: AppConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<BlockMonitorService>(BlockMonitorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should initialize monitoring correctly', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockResolvedValueOnce(1000);
      await service.onModuleInit();
      expect(mockBlockchainService.getCurrentBlockNumber).toHaveBeenCalled();
    });

    it('should handle initialization errors', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockRejectedValueOnce(
        new Error('Failed'),
      );
      await expect(service.onModuleInit()).rejects.toThrow();
    });
  });

  describe('monitorBlocks', () => {
    beforeEach(() => {
      // Reset the monitoring state
      (service as any).isMonitoring = false;
      (service as any).lastProcessedBlock = 990;
    });

    it('should process new blocks when available', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockResolvedValueOnce(1000);
      mockBlockchainService.getBlock.mockResolvedValue({
        number: 1000,
        hash: '0x123',
        timestamp: 1000000,
        transactions: [],
      } as any);

      await service.monitorBlocks();

      expect(mockBlockchainService.getBlock).toHaveBeenCalled();
      expect(mockCacheManager.set).toHaveBeenCalled();
      expect(mockDiscordNotifier.notifyNewBlock).toHaveBeenCalled();
    });

    it('should not process blocks when already monitoring', async () => {
      (service as any).isMonitoring = true;
      await service.monitorBlocks();
      expect(
        mockBlockchainService.getCurrentBlockNumber,
      ).not.toHaveBeenCalled();
    });

    it('should handle errors during monitoring', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockRejectedValueOnce(
        new Error('Failed'),
      );
      await service.monitorBlocks();
      expect(service['isMonitoring']).toBeFalsy();
    });
  });

  describe('getRecentBlocks', () => {
    const mockBlock: BlockData = {
      number: 1000,
      hash: '0x123',
      timestamp: 1000000,
      transactions: [],
    };

    beforeEach(() => {
      (service as any).lastProcessedBlock = 1000;
    });

    it('should return cached blocks', async () => {
      mockCacheManager.get.mockResolvedValue([JSON.stringify(mockBlock)]);

      const blocks = await service.getRecentBlocks(1);

      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toEqual(mockBlock);
      expect(mockCacheManager.get).toHaveBeenCalledWith('block:1000');
    });

    it('should handle empty array from cache', async () => {
      mockCacheManager.get.mockResolvedValue([]);
      const blocks = await service.getRecentBlocks(1);
      expect(blocks).toHaveLength(0);
    });

    it('should handle null from cache', async () => {
      mockCacheManager.get.mockResolvedValue(null);
      const blocks = await service.getRecentBlocks(1);
      expect(blocks).toHaveLength(0);
    });

    it('should handle invalid JSON in cache', async () => {
      mockCacheManager.get.mockResolvedValue(['invalid json']);
      const blocks = await service.getRecentBlocks(1);
      expect(blocks).toHaveLength(0);
    });

    it('should handle cache errors', async () => {
      mockCacheManager.get.mockRejectedValue(new Error('Cache error'));
      const blocks = await service.getRecentBlocks(1);
      expect(blocks).toHaveLength(0);
    });

    it('should return empty array when no blocks processed', async () => {
      (service as any).lastProcessedBlock = null;
      const blocks = await service.getRecentBlocks();
      expect(blocks).toHaveLength(0);
    });
  });

  describe('processNewBlocks', () => {
    const mockBlock = {
      number: 1000,
      hash: '0x123',
      timestamp: 1000000,
      transactions: [],
    };

    it('should process and cache blocks successfully', async () => {
      mockBlockchainService.getBlock.mockResolvedValue(mockBlock as any);
      mockCacheManager.get.mockResolvedValue(JSON.stringify(mockBlock));

      await (service as any).processNewBlocks(1000, 1001);

      expect(mockBlockchainService.getBlock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.set).toHaveBeenCalledTimes(2);
    });

    it('should handle block processing errors', async () => {
      mockBlockchainService.getBlock
        .mockRejectedValueOnce(new Error('Failed'))
        .mockResolvedValueOnce(mockBlock as any);

      await (service as any).processNewBlocks(1000, 1001);

      expect(mockBlockchainService.getBlock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.set).toHaveBeenCalledTimes(1);
    });

    it('should handle cache errors', async () => {
      mockBlockchainService.getBlock.mockResolvedValue(mockBlock as any);
      mockCacheManager.set.mockRejectedValueOnce(new Error('Cache error'));

      await (service as any).processNewBlocks(1000, 1000);

      expect(mockBlockchainService.getBlock).toHaveBeenCalled();
    });
  });
});
