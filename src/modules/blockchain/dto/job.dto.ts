import { ApiProperty } from '@nestjs/swagger';

export class JobDto {
  @ApiProperty({ description: 'Job contract address' })
  address: string;

  @ApiProperty({ description: 'Whether the job can be worked on' })
  canWork: boolean;

  @ApiProperty({ description: 'Job execution arguments' })
  args?: string;

  @ApiProperty({ description: 'Whether the job exists in the sequencer' })
  exists: boolean;
}
