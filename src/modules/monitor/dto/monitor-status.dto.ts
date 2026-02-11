import { ApiProperty } from '@nestjs/swagger';
import { JobDto } from '../../blockchain/dto/job.dto';
import { BlockDataDto } from 'src/modules/monitor/dto/block-data.dto';

export class MonitorStatusDto {
  @ApiProperty({ type: () => BlockDataDto, isArray: true })
  recentBlocks: BlockDataDto[];

  @ApiProperty({ type: () => JobDto, isArray: true })
  recentJobs: JobDto[];
}
