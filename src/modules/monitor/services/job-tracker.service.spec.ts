import { Test, TestingModule } from '@nestjs/testing';
import { JobTrackerService } from './job-tracker.service';
import { BlockchainService } from '../../blockchain/services/blockchain.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';

describe('JobTrackerService', () => {
  let service: JobTrackerService;
  let mockBlockchainService: jest.Mocked<BlockchainService>;
  let mockCacheManager: jest.Mocked<Cache>;
  let mockDiscordNotifier: jest.Mocked<DiscordNotifierService>;
  let mockConfigService: jest.Mocked<AppConfigService>;

  beforeEach(async () => {
    mockBlockchainService = {
      getSequencerJobs: jest.fn(),
      getCurrentBlockNumber: jest.fn(),
    } as any;

    mockCacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      mget: jest.fn(),
    } as any;

    mockDiscordNotifier = {
      notifyInactiveJob: jest.fn(),
    } as any;

    mockConfigService = {
      monitorConfig: {
        cacheKeys: {
          jobPrefix: 'job:',
        },
      },
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobTrackerService,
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

    service = module.get<JobTrackerService>(JobTrackerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should initialize jobs correctly', async () => {
      const mockJobs = [
        { id: '1', blockNumber: 1000 },
        { id: '2', blockNumber: 1001 },
      ];
      mockBlockchainService.getSequencerJobs.mockResolvedValueOnce(
        mockJobs as Job[],
      );

      await service.onModuleInit();

      expect(mockBlockchainService.getSequencerJobs).toHaveBeenCalled();
      expect(mockCacheManager.set).toHaveBeenCalledTimes(2);
    });

    it('should handle initialization errors', async () => {
      mockBlockchainService.getSequencerJobs.mockRejectedValueOnce(
        new Error('Failed'),
      );

      await service.onModuleInit();

      expect(mockBlockchainService.getSequencerJobs).toHaveBeenCalled();
      expect(mockCacheManager.set).not.toHaveBeenCalled();
    });
  });

  describe('createJob', () => {
    const mockJobData = {
      id: 'job_1',
      status: JobStatus.PENDING,
      blockNumber: 1000,
      metadata: { some: 'data' },
    };

    it('should create and cache a new job', async () => {
      const result = await service.createJob(mockJobData);

      expect(result.id).toBe(mockJobData.id);
      expect(result.status).toBe(JobStatus.PENDING);
      expect(mockCacheManager.set).toHaveBeenCalledWith(
        `job:${mockJobData.id}`,
        expect.objectContaining({
          id: mockJobData.id,
          status: JobStatus.PENDING,
        }),
      );
    });

    it('should generate job ID if not provided', async () => {
      const jobDataWithoutId = mockJobData;
      delete jobDataWithoutId.id;
      const result = await service.createJob(jobDataWithoutId);

      expect(result.id).toMatch(/^job_\d+$/);
      expect(mockCacheManager.set).toHaveBeenCalled();
    });
  });

  describe('updateJobStatus', () => {
    const mockJob: Job = {
      id: 'job_1',
      status: JobStatus.PENDING,
      blockNumber: 1000,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: { some: 'data' },
    };

    beforeEach(() => {
      mockCacheManager.get.mockResolvedValue(mockJob);
      mockDiscordNotifier.notifyInactiveJob.mockResolvedValue(undefined);
    });

    it('should update job status and notify Discord', async () => {
      mockBlockchainService.getCurrentBlockNumber.mockResolvedValueOnce(1000);
      const result = await service.updateJobStatus(
        mockJob.id,
        JobStatus.COMPLETED,
      );

      expect(result.status).toBe(JobStatus.COMPLETED);
      expect(mockCacheManager.set).toHaveBeenCalled();
      expect(mockDiscordNotifier.notifyInactiveJob).toHaveBeenCalledWith(
        result,
        1000,
      );
    });

    it('should handle non-existent job', async () => {
      mockCacheManager.get.mockResolvedValueOnce(null);

      await expect(
        service.updateJobStatus('non_existent', JobStatus.COMPLETED),
      ).rejects.toThrow('Job non_existent not found');
    });

    it('should update job with error message', async () => {
      const errorMsg = 'Processing failed';
      mockBlockchainService.getCurrentBlockNumber.mockResolvedValueOnce(1000);
      const result = await service.updateJobStatus(
        mockJob.id,
        JobStatus.FAILED,
        errorMsg,
      );

      expect(result.status).toBe(JobStatus.FAILED);
      expect(result.error).toBe(errorMsg);
      expect(mockDiscordNotifier.notifyInactiveJob).toHaveBeenCalledWith(
        result,
        1000,
      );
    });
  });

  describe('getJob', () => {
    const mockJob: Job = {
      id: 'job_1',
      status: JobStatus.PENDING,
      blockNumber: 1000,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: { some: 'data' },
    };

    it('should return cached job', async () => {
      mockCacheManager.get.mockResolvedValueOnce(mockJob);

      const result = await service.getJob(mockJob.id);

      expect(result).toEqual(mockJob);
      expect(mockCacheManager.get).toHaveBeenCalledWith(`job:${mockJob.id}`);
    });

    it('should return null for non-existent job', async () => {
      mockCacheManager.get.mockResolvedValueOnce(null);

      const result = await service.getJob('non_existent');

      expect(result).toBeNull();
    });
  });

  describe('getRecentJobs', () => {
    let localMockJobs: Job[];

    beforeEach(() => {
      localMockJobs = [
        {
          id: 'job_1',
          status: JobStatus.COMPLETED,
          blockNumber: 1001,
          createdAt: new Date('2024-01-02'),
          updatedAt: new Date('2024-01-02'),
          metadata: { some: 'data' },
        },
        {
          id: 'job_2',
          status: JobStatus.PENDING,
          blockNumber: 1000,
          createdAt: new Date('2024-01-01'),
          updatedAt: new Date('2024-01-01'),
          metadata: { some: 'other_data' },
        },
      ];

      mockCacheManager.mget.mockImplementation((keys: string[]) => {
        const limitedJobs = localMockJobs.slice(0, keys.length);
        return Promise.resolve(limitedJobs as [unknown]);
      });

      mockCacheManager.del.mockImplementation((key: string) => {
        localMockJobs = localMockJobs.filter((job) => job.id !== key);
        return Promise.resolve(true);
      });
    });

    it('should return recent jobs sorted by creation date', async () => {
      const result = await service.getRecentJobs(2);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('job_1'); // Most recent first
      expect(result[1].id).toBe('job_2');
    });

    it('should respect the limit parameter', async () => {
      const result = await service.getRecentJobs(1);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('job_1');
    });

    it('should handle empty cache', async () => {
      (service as any).cacheManager.del('job_1');
      (service as any).cacheManager.del('job_2');

      const result = await service.getRecentJobs();

      expect(result).toHaveLength(0);
    });
  });
});
