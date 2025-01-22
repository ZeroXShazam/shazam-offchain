import { Test, TestingModule } from '@nestjs/testing';
import { MonitorService } from './monitor.service';
import { BlockMonitorService } from './block-monitor.service';
import { JobTrackerService } from './job-tracker.service';
import { BlockData } from '../interfaces/block-data.interface';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';

describe('MonitorService', () => {
  let service: MonitorService;
  let mockBlockMonitorService: jest.Mocked<BlockMonitorService>;
  let mockJobTrackerService: jest.Mocked<JobTrackerService>;

  beforeEach(async () => {
    mockBlockMonitorService = {
      getRecentBlocks: jest.fn(),
    } as any;

    mockJobTrackerService = {
      getRecentJobs: jest.fn(),
      getJob: jest.fn(),
      createJob: jest.fn(),
      updateJobStatus: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MonitorService,
        {
          provide: BlockMonitorService,
          useValue: mockBlockMonitorService,
        },
        {
          provide: JobTrackerService,
          useValue: mockJobTrackerService,
        },
      ],
    }).compile();

    service = module.get<MonitorService>(MonitorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getRecentBlocks', () => {
    const mockBlocks: BlockData[] = [
      {
        number: 1001,
        hash: '0x123',
        timestamp: 1000001,
        transactions: ['0xtx1', '0xtx2'],
      },
      {
        number: 1000,
        hash: '0x456',
        timestamp: 1000000,
        transactions: ['0xtx3'],
      },
    ];

    it('should return recent blocks', async () => {
      mockBlockMonitorService.getRecentBlocks.mockResolvedValueOnce(mockBlocks);

      const result = await service.getRecentBlocks(2);

      expect(result).toEqual(mockBlocks);
      expect(mockBlockMonitorService.getRecentBlocks).toHaveBeenCalledWith(2);
    });

    it('should handle empty blocks', async () => {
      mockBlockMonitorService.getRecentBlocks.mockResolvedValueOnce([]);

      const result = await service.getRecentBlocks(2);

      expect(result).toEqual([]);
    });

    it('should handle errors', async () => {
      mockBlockMonitorService.getRecentBlocks.mockRejectedValueOnce(
        new Error('Failed'),
      );

      await expect(service.getRecentBlocks(2)).rejects.toThrow('Failed');
    });
  });

  describe('getRecentJobs', () => {
    const mockJobs: Job[] = [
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

    it('should return recent jobs', async () => {
      mockJobTrackerService.getRecentJobs.mockResolvedValueOnce(mockJobs);

      const result = await service.getRecentJobs(2);

      expect(result).toEqual(mockJobs);
      expect(mockJobTrackerService.getRecentJobs).toHaveBeenCalledWith(2);
    });

    it('should handle empty jobs', async () => {
      mockJobTrackerService.getRecentJobs.mockResolvedValueOnce([]);

      const result = await service.getRecentJobs(2);

      expect(result).toEqual([]);
    });

    it('should handle errors', async () => {
      mockJobTrackerService.getRecentJobs.mockRejectedValueOnce(
        new Error('Failed'),
      );

      await expect(service.getRecentJobs(2)).rejects.toThrow('Failed');
    });
  });

  describe('getJob', () => {
    const mockJob: Job = {
      id: 'job_1',
      status: JobStatus.COMPLETED,
      blockNumber: 1001,
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
      metadata: { some: 'data' },
    };

    it('should return specific job', async () => {
      mockJobTrackerService.getJob.mockResolvedValueOnce(mockJob);

      const result = await service.getJob('job_1');

      expect(result).toEqual(mockJob);
      expect(mockJobTrackerService.getJob).toHaveBeenCalledWith('job_1');
    });

    it('should return null for non-existent job', async () => {
      mockJobTrackerService.getJob.mockResolvedValueOnce(null);

      const result = await service.getJob('non_existent');

      expect(result).toBeNull();
    });

    it('should handle errors', async () => {
      mockJobTrackerService.getJob.mockRejectedValueOnce(new Error('Failed'));

      await expect(service.getJob('job_1')).rejects.toThrow('Failed');
    });
  });
});
