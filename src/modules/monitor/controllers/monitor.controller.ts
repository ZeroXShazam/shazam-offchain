import { Controller, Get } from '@nestjs/common';
import { BlockMonitorService } from '../services/block-monitor.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Monitor')
@Controller('monitor')
export class MonitorController {
  constructor(private readonly blockMonitorService: BlockMonitorService) {}

  @Get('getRecentEvents')
  @ApiOperation({ summary: 'Get recent events' })
  @ApiResponse({
    status: 200,
    description: 'Returns recent events of sequencer',
  })
  async getRecentEvents() {
    return this.blockMonitorService.getRecentEvents();
  }
}
