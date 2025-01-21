import { Controller, Get, Param, Query } from '@nestjs/common';
import { MonitorService } from '../services/monitor.service';
import { BlockMonitorService } from '../services/block-monitor.service';
import { JobTrackerService } from '../services/job-tracker.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Monitor')
@Controller('monitor')
export class MonitorController {
  constructor(
    private readonly monitorService: MonitorService,
    private readonly blockMonitorService: BlockMonitorService,
    private readonly jobTrackerService: JobTrackerService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Get overall monitoring status' })
  @ApiResponse({
    status: 200,
    description: 'Returns recent blocks and jobs status',
  })
  async getStatus() {
    return this.monitorService.getMonitoringStatus();
  }

  @Get('blocks')
  @ApiOperation({ summary: 'Get recent blocks' })
  @ApiResponse({
    status: 200,
    description: 'Returns list of recent blocks',
  })
  async getRecentBlocks(@Query('count') count: number = 10) {
    return this.blockMonitorService.getRecentBlocks(count);
  }

  @Get('jobs')
  @ApiOperation({ summary: 'Get recent jobs' })
  @ApiResponse({
    status: 200,
    description: 'Returns list of recent jobs',
  })
  async getRecentJobs(@Query('limit') limit: number = 10) {
    return this.jobTrackerService.getRecentJobs(limit);
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Get job details' })
  @ApiResponse({
    status: 200,
    description: 'Returns job details',
  })
  async getJob(@Param('jobId') jobId: string) {
    return this.jobTrackerService.getJob(jobId);
  }
}
