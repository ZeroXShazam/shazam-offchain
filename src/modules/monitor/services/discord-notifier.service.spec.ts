import { Test, TestingModule } from '@nestjs/testing';
import { DiscordNotifierService } from './discord-notifier.service';
import { AppConfigService } from '../../../config/app/config.service';
import { BlockData } from '../interfaces/block-data.interface';
import { Job, JobStatus } from '../../blockchain/interfaces/job.interface';

describe('DiscordNotifierService', () => {
  let service: DiscordNotifierService;
  let mockConfigService: jest.Mocked<AppConfigService>;
  let mockFetch: jest.SpyInstance;

  beforeEach(async () => {
    mockConfigService = {
      discordWebhookUrl: 'https://discord.webhook.url',
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscordNotifierService,
        {
          provide: AppConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<DiscordNotifierService>(DiscordNotifierService);

    // Mock global fetch
    mockFetch = jest.spyOn(global, 'fetch').mockImplementation(
      async () =>
        ({
          ok: true,
        }) as Response,
    );
  });

  afterEach(() => {
    mockFetch.mockRestore();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('notifyNewBlock', () => {
    const mockBlock: BlockData = {
      number: 1000,
      hash: '0x123',
      timestamp: 1000000,
      transactions: ['0xtx1', '0xtx2'],
    };

    it('should send block notification', async () => {
      await service.notifyNewBlock(mockBlock);

      expect(mockFetch).toHaveBeenCalledWith(
        mockConfigService.discordWebhookUrl,
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }),
      );
    });

    it('should handle API errors', async () => {
      mockFetch.mockImplementationOnce(
        async () =>
          ({
            ok: false,
            status: 429,
          }) as Response,
      );

      await expect(service.notifyNewBlock(mockBlock)).rejects.toThrow();
    });
  });

  describe('notifyInactiveJob', () => {
    const mockJob: Job = {
      id: 'job_1',
      status: JobStatus.COMPLETED,
      blockNumber: 1000,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: { some: 'data' },
    };

    it('should send notification when blocks are above threshold', async () => {
      const currentBlock = 1010;
      await service.notifyInactiveJob(mockJob, currentBlock);

      expect(mockFetch).toHaveBeenCalledWith(
        mockConfigService.discordWebhookUrl,
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }),
      );
    });
  });
});
