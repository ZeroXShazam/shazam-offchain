import { Test, TestingModule } from '@nestjs/testing';
import { RpcService } from './rpc.service';
import { ethers } from 'ethers';

describe('RpcService', () => {
  let service: RpcService;
  let mockProvider: jest.Mocked<ethers.JsonRpcProvider>;

  beforeEach(async () => {
    mockProvider = {
      getBlockNumber: jest.fn(),
      getNetwork: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: ethers.JsonRpcProvider,
          useValue: mockProvider,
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

      const results = await service.batchRequest(mockRequests, 2);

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
        'Request failed',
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
      mockProvider.getNetwork.mockRejectedValue(new Error('Provider error'));
      await expect(service.getNetwork()).rejects.toThrow('Provider error');
    });
  });
});
