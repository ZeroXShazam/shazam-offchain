import { Test, TestingModule } from '@nestjs/testing';
import { RpcService } from '../services/rpc.service';
import { ethers } from 'ethers';
import { BlockchainErrors } from '../constants/errors.constant';
import { AppConfigService } from '../../../config/app/config.service';
import { SEQUENCER_ABI } from '../constants/sequencer.abi';

describe('RpcService', () => {
  let service: RpcService;
  let mockProvider: jest.Mocked<ethers.JsonRpcProvider>;
  let mockConfigService: jest.Mocked<AppConfigService>;
  beforeEach(async () => {
    mockProvider = {
      getBlockNumber: jest.fn(),
      getNetwork: jest.fn(),
      getBlock: jest.fn(),
      getLogs: jest.fn(),
      Contract: jest.fn(),
    } as any;

    mockConfigService = {
      rpcConfig: {
        maxRetries: 3,
        retryDelay: 1000,
      },
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: ethers.JsonRpcProvider,
          useValue: mockProvider,
        },
        {
          provide: AppConfigService,
          useValue: mockConfigService,
        },
        RpcService,
      ],
    }).compile();

    service = module.get<RpcService>(RpcService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('batchRequest', () => {
    it('should process requests in batches', async () => {
      const mockRequests = [
        jest.fn().mockResolvedValue(1),
        jest.fn().mockResolvedValue(2),
        jest.fn().mockResolvedValue(3),
        jest.fn().mockResolvedValue(4),
        jest.fn().mockResolvedValue(5),
        jest.fn().mockResolvedValue(6),
      ];

      const results = await service.batchRequest(mockRequests);

      expect(results).toEqual([1, 2, 3, 4, 5, 6]);
      mockRequests.forEach((req) => expect(req).toHaveBeenCalledTimes(1));
    });

    it('should handle errors in batch requests', async () => {
      const mockRequests = [
        jest.fn().mockResolvedValue(1),
        jest.fn().mockRejectedValue(new Error('Request failed')),
        jest.fn().mockResolvedValue(3),
      ];

      await expect(service.batchRequest(mockRequests)).rejects.toThrow(
        BlockchainErrors.RPC_REQUEST_FAILED,
      );
    });
  });

  describe('getBlockNumber', () => {
    it('should return current block number', async () => {
      mockProvider.getBlockNumber.mockResolvedValue(12345);

      const result = await service.getBlockNumber();

      expect(result).toBe(12345);
      expect(mockProvider.getBlockNumber).toHaveBeenCalledTimes(1);
    });

    it('should handle provider errors', async () => {
      mockProvider.getBlockNumber.mockRejectedValue(
        new Error('Provider error'),
      );

      await expect(service.getBlockNumber()).rejects.toThrow('Provider error');
    });

    it('should return block number successfully', async () => {
      mockProvider.getBlockNumber.mockResolvedValueOnce(Number(BigInt(100)));
      const result = await service.getBlockNumber();
      expect(result).toBe(100);
    });

    it('should retry on failure and eventually succeed', async () => {
      mockProvider.getBlockNumber
        .mockRejectedValueOnce(new Error(BlockchainErrors.RPC_REQUEST_FAILED))
        .mockRejectedValueOnce(new Error(BlockchainErrors.RPC_REQUEST_FAILED))
        .mockResolvedValueOnce(Number(BigInt(100)));

      const result = await service.getBlockNumber();
      expect(result).toBe(100);
      expect(mockProvider.getBlockNumber).toHaveBeenCalledTimes(3);
    });

    it('should throw error after max retries', async () => {
      mockProvider.getBlockNumber.mockRejectedValue(
        new Error(BlockchainErrors.RPC_REQUEST_FAILED),
      );

      await expect(service.getBlockNumber()).rejects.toThrow(
        BlockchainErrors.RPC_REQUEST_FAILED,
      );
      expect(mockProvider.getBlockNumber).toHaveBeenCalledTimes(3);
    });
  });

  describe('getNetwork', () => {
    it('should return the network', async () => {
      mockProvider.getNetwork.mockResolvedValue({
        name: 'mainnet',
        chainId: 1,
      } as any);

      const result = await service.getNetwork();
      expect(result).toEqual({
        name: 'mainnet',
        chainId: 1,
      });
    });
    it('should handle provider errors', async () => {
      mockProvider.getNetwork.mockRejectedValue(
        new Error(BlockchainErrors.RPC_REQUEST_FAILED),
      );
      await expect(service.getNetwork()).rejects.toThrow(
        BlockchainErrors.RPC_REQUEST_FAILED,
      );
    });
  });

  describe('getBlock', () => {
    const mockBlock = {
      number: 100,
      hash: '0x123',
      timestamp: 1000000,
    };

    it('should return block successfully', async () => {
      mockProvider.getBlock.mockResolvedValueOnce(mockBlock as any);
      const result = await service.getBlock(100);
      expect(result).toEqual(mockBlock);
    });

    it('should retry on failure and eventually succeed', async () => {
      mockProvider.getBlock
        .mockRejectedValueOnce(new Error(BlockchainErrors.RPC_REQUEST_FAILED))
        .mockRejectedValueOnce(new Error(BlockchainErrors.RPC_REQUEST_FAILED))
        .mockResolvedValueOnce(mockBlock as any);

      const result = await service.getBlock(100);
      expect(result).toEqual(mockBlock);
      expect(mockProvider.getBlock).toHaveBeenCalledTimes(3);
    });

    it('should throw error after max retries', async () => {
      mockProvider.getBlock.mockRejectedValue(
        new Error(BlockchainErrors.RPC_REQUEST_FAILED),
      );

      await expect(service.getBlock(100)).rejects.toThrow(
        BlockchainErrors.RPC_REQUEST_FAILED,
      );
      expect(mockProvider.getBlock).toHaveBeenCalledTimes(3);
    });
  });
  describe('getLogs', () => {
    const mockLogs = [
      {
        provider: mockProvider,
        address: '0x123',
        blockNumber: 100,
        blockHash: '0xabc',
        transactionHash: '0xdef',
        transactionIndex: 0,
        logIndex: 0,
        removed: false,
        data: '0x',
        topics: [],
      },
      {
        provider: mockProvider,
        address: '0x123',
        blockNumber: 100,
        blockHash: '0xabc',
        transactionHash: '0xdef',
        transactionIndex: 0,
        logIndex: 0,
        removed: false,
        data: '0x',
        topics: [],
      },
      {
        provider: mockProvider,
        address: '0x124',
        blockNumber: 101,
        blockHash: '0xabc',
        transactionHash: '0xdef',
        transactionIndex: 0,
        logIndex: 0,
        removed: false,
        data: '0x',
        topics: [],
      },
    ] as unknown as ethers.Log[];
    it('should get logs successfully', async () => {
      mockProvider.getLogs.mockImplementation(async (filter) => {
        return mockLogs.filter((log) => log.address === filter.address);
      });

      const logs = await service.getLogs({
        address: '0x123',
        fromBlock: 100,
        toBlock: 200,
      });

      expect(logs).toHaveLength(2);
      expect(logs[0]).toMatchObject({
        address: '0x123',
        blockNumber: 100,
        blockHash: '0xabc',
        transactionHash: '0xdef',
        transactionIndex: 0,
        logIndex: 0,
        removed: false,
        data: '0x',
        topics: [],
      });
    });
  });
  describe('Initialize Contract', () => {
    it('should initialize contract successfully', async () => {
      const contract = await service.initializeContract(
        '0x123',
        new ethers.Interface(SEQUENCER_ABI),
      );
      expect(contract).toBeDefined();
    });
  });
});
