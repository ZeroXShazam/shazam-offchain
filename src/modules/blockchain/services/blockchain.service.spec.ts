import { Test, TestingModule } from '@nestjs/testing';
import { BlockchainService } from './blockchain.service';
import { RpcService } from './rpc.service';
import { ethers } from 'ethers';
import { AppConfigService } from '../../../config/app/config.service';
import { AppConfigModule } from '../../../config/app/config.module';
import { BlockchainErrors } from '../constants/errors.constant';

describe('BlockchainService', () => {
  let service: BlockchainService;
  let mockProvider: jest.Mocked<ethers.JsonRpcProvider>;
  let mockContract: jest.Mocked<ethers.Contract>;
  let mockRpcService: jest.Mocked<RpcService>;
  let mockConfigService: jest.Mocked<AppConfigService>;

  beforeEach(async () => {
    // Create mock contract
    mockContract = {
      numJobs: jest.fn().mockResolvedValue(ethers.getBigInt(5)),
      jobAt: jest.fn().mockResolvedValue('0x123...'),
      hasJob: jest.fn().mockResolvedValue(true),
      getNextJobs: jest.fn().mockResolvedValue([]),
      numNetworks: jest.fn().mockResolvedValue(ethers.getBigInt(2)),
      networkAt: jest.fn().mockResolvedValue('0x456...'),
    } as unknown as jest.Mocked<ethers.Contract>;

    mockProvider = {
      getNetwork: jest.fn().mockResolvedValue({ name: 'mainnet', chainId: 1 }),
    } as unknown as jest.Mocked<ethers.JsonRpcProvider>;

    mockRpcService = {
      getBlockNumber: jest.fn().mockResolvedValue(12345),
      getNetwork: jest.fn().mockResolvedValue({ name: 'mainnet', chainId: 1 }),
      batchRequest: jest
        .fn()
        .mockImplementation((requests) =>
          Promise.all(requests.map((r) => r())),
        ),
    } as unknown as jest.Mocked<RpcService>;

    mockConfigService = {
      get sequencerAddress() {
        return '0x78';
      },
      get rpcConfig() {
        return {
          url: 'http://localhost:8545',
          maxRetries: 3,
          retryDelay: 1000,
        };
      },
      get monitorConfig() {
        return {
          maxInitialBlocks: 1000,
          maxRegularBlocks: 100,
          batchSize: 2,
        };
      },
    } as unknown as jest.Mocked<AppConfigService>;

    jest.spyOn(ethers, 'Contract').mockImplementation(() => mockContract);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BlockchainService,
        {
          provide: ethers.JsonRpcProvider,
          useValue: mockProvider,
        },
        {
          provide: AppConfigService,
          useValue: mockConfigService,
        },
        {
          provide: RpcService,
          useValue: mockRpcService,
        },
      ],
      imports: [AppConfigModule],
    }).compile();

    service = module.get<BlockchainService>(BlockchainService);
    await service.onModuleInit();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getWorkableJobs', () => {
    it('should return empty array when no jobs are available', async () => {
      mockContract.hasJob.mockResolvedValue(false);
      const result = await service.getWorkableJobs('network1');
      expect(result).toEqual([]);
      expect(mockContract.jobAt).toHaveBeenCalledWith(0);
    });

    it('should return multiple workable jobs', async () => {
      const mockJobs = [
        { job: '0x123...', canWork: true, args: '0x1', exists: true },
        { job: '0x456...', canWork: false, args: '0x2', exists: true },
        { job: '0x789...', canWork: true, args: '0x3', exists: true },
      ];
      mockContract.numJobs.mockResolvedValue(3);
      mockContract.jobAt.mockImplementation((index: number) =>
        Promise.resolve(mockJobs[index].job),
      );
      mockContract.hasJob.mockImplementation((job: string) =>
        Promise.resolve(job !== '0x456...'),
      );

      const result = await service.getWorkableJobs('network1');

      expect(result).toHaveLength(2);
      expect(result[0].canWork).toBe(true);
      expect(result[1].canWork).toBe(true);
      expect(result).toEqual(
        mockJobs
          .filter((job) => job.canWork)
          .map((job) => ({
            address: job.job,
            canWork: job.canWork,
            exists: true,
          })),
      );
    });

    it('should handle malformed job data', async () => {
      const malformedJobs = [
        { job: '0x123...', canWork: true }, // missing args
        { job: '0x456...', args: '0x2' }, // missing canWork
        null, // null entry
        { invalid: 'data' }, // completely wrong format
      ];
      mockContract.getNextJobs.mockResolvedValue(malformedJobs);

      const result = await service.getWorkableJobs('network1');

      expect(result).toBeDefined();
      result.forEach((job) => {
        expect(job).toHaveProperty('address');
        expect(job).toHaveProperty('canWork');
        expect(job).toHaveProperty('exists');
      });
    });
  });

  describe('getJob', () => {
    it('should return job details for existing job', async () => {
      const jobAddress = '0x123...';
      mockContract.jobAt.mockResolvedValue(jobAddress);
      mockContract.hasJob.mockResolvedValue(true);

      const result = await service.getJob(0);

      expect(result).toEqual({
        address: jobAddress,
        canWork: false,
        exists: true,
      });
    });

    it('should handle non-existent job index', async () => {
      mockContract.jobAt.mockResolvedValue('0x0');
      mockContract.hasJob.mockResolvedValue(false);

      const result = await service.getJob(999);

      expect(result.exists).toBe(false);
    });

    it('should handle contract errors', async () => {
      mockContract.jobAt.mockRejectedValue(new Error('Contract error'));

      await expect(service.getJob(0)).rejects.toThrow('Contract error');
    });
  });

  describe('getNetworks', () => {
    it('should return empty array when no networks exist', async () => {
      mockContract.numNetworks.mockResolvedValue(ethers.getBigInt(0));
      const result = await service.getNetworks();
      expect(result).toEqual([]);
    });

    it('should return all networks when multiple exist', async () => {
      const mockNetworks = ['network1', 'network2', 'network3'];
      mockContract.numNetworks.mockResolvedValue(
        ethers.getBigInt(mockNetworks.length),
      );
      mockContract.networkAt.mockImplementation((index: number) =>
        Promise.resolve(mockNetworks[index]),
      );

      const result = await service.getNetworks();
      console.log(result);

      expect(result).toEqual(mockNetworks);
      expect(result).toHaveLength(mockNetworks.length);
    });

    it('should handle batch request errors', async () => {
      mockContract.numNetworks.mockResolvedValue(ethers.getBigInt(2));
      mockRpcService.batchRequest.mockRejectedValue(
        new Error(BlockchainErrors.NETWORK_NOT_SUPPORTED),
      );

      await expect(service.getNetworks()).rejects.toThrow(
        BlockchainErrors.NETWORK_NOT_SUPPORTED,
      );
    });
  });

  describe('getJobCount', () => {
    it('should return zero when no jobs exist', async () => {
      mockContract.numJobs.mockResolvedValue(ethers.getBigInt(0));

      const result = await service.getJobCount();

      expect(result).toBe(0);
    });

    it('should handle large numbers of jobs', async () => {
      const largeNumber = ethers.getBigInt(Number.MAX_SAFE_INTEGER);
      mockContract.numJobs.mockResolvedValue(largeNumber);

      const result = await service.getJobCount();

      expect(result).toBe(Number(largeNumber));
    });

    it('should handle contract errors', async () => {
      mockContract.numJobs.mockRejectedValue(new Error('Contract error'));

      await expect(service.getJobCount()).rejects.toThrow('Contract error');
    });
  });

  describe('initialization', () => {
    it('should handle provider connection errors', async () => {
      mockRpcService.getBlockNumber.mockRejectedValue(
        new Error('Provider error'),
      );

      await expect(service.onModuleInit()).rejects.toThrow('Provider error');
    });

    it('should handle missing sequencer address', async () => {
      jest
        .spyOn(mockConfigService, 'sequencerAddress', 'get')
        .mockReturnValue(undefined);

      await expect(service.onModuleInit()).rejects.toThrow(
        'Sequencer address not configured',
      );
    });

    it('should initialize with valid configuration', async () => {
      await expect(service.onModuleInit()).resolves.not.toThrow();

      expect(mockRpcService.getBlockNumber).toHaveBeenCalled();
      expect(mockRpcService.batchRequest).toHaveBeenCalled();
      expect(mockContract.numJobs).toHaveBeenCalled();
    });
  });
});
