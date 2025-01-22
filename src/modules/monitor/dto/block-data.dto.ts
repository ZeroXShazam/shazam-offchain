import { ApiProperty } from '@nestjs/swagger';

export class BlockDataDto {
  @ApiProperty({ description: 'Block number' })
  blockNumber: number;

  @ApiProperty({ description: 'Block hash' })
  blockHash: string;

  @ApiProperty({ description: 'Block timestamp' })
  timestamp: number;
}
