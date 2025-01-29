import { Test, TestingModule } from '@nestjs/testing';
import { BlockMonitorService } from './block-monitor.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';
import * as ethers from 'ethers';

describe('BlockMonitorService', () => {
  let service: BlockMonitorService;
  let mockBlockchainService: jest.Mocked<BlockchainService>;
  let mockCacheManager: jest.Mocked<Cache>;
  let mockDiscordNotifier: jest.Mocked<DiscordNotifierService>;
  let mockConfigService: jest.Mocked<AppConfigService>;

  beforeEach(async () => {
    jest.useFakeTimers(); // Use fake timers for tests

    mockBlockchainService = {
      getCurrentBlockNumber: jest.fn().mockResolvedValue(2000),
      getBlock: jest.fn(),
      getSequencerJobs: jest.fn().mockResolvedValue([]),
      getRecentEvents: jest.fn().mockResolvedValue({}),
    } as any;

    mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    } as any;

    mockDiscordNotifier = {
      notifyInactiveJob: jest.fn(),
    } as any;
    mockConfigService = {
      monitorConfig: {
        cacheKeys: {
          blockPrefix: 'block:',
        },
        maxInitialBlocks: 1000,
        maxRegularBlocks: 100,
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

  afterEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers(); // Clear any pending timers
    jest.useRealTimers(); // Reset to real timers
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should initialize monitoring correctly', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockResolvedValueOnce(1000);
      await service.onModuleInit();
      expect(mockBlockchainService.getSequencerJobs).toHaveBeenCalled();
    });

    it('should handle initialization errors', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockRejectedValueOnce(
        new Error('Failed'),
      );
      await expect(service.onModuleInit()).rejects.toThrow();
    });
  });

  describe('getRecentEvents', () => {
    it('should return recent events', async () => {
      const result = await service.getRecentEvents();
      expect(result).toEqual({});
    });
  });
  describe('checkIfJobsIsActive', () => {
    it('should notify inactive jobs', async () => {
      await service.checkIfJobsIsActive({
        '0x123': [
          {
            provider: mockBlockchainService,
            address: '0x123',
            blockNumber: 1000,
            blockHash: '0x123',
            transactionHash: '0x123',
            transactionIndex: 0,
            index: 0,
            removed: false,
            data: '0x123',
            topics: [],
            getBlock: jest.fn(),
            getTransaction: jest.fn(),
            getTransactionReceipt: jest.fn(),
          } as unknown as ethers.Log,
        ],
        '0x456': [],
      });
      expect(mockDiscordNotifier.notifyInactiveJob).toHaveBeenCalled();
    });
  });

  describe('startMonitoring', () => {
    it('should start monitoring blocks', async () => {
      await service.startMonitoring();
      jest.advanceTimersByTime(5000); // Advance timers by monitoring interval
      expect(mockBlockchainService.getCurrentBlockNumber).toHaveBeenCalled();
    });
  });

  afterAll(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });
});
