import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { FindingMasterValueType } from '../../admin/entities/finding-master-value.entity.js';

export class FindingMasterValueDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty({ enum: FindingMasterValueType })
  @AutoMap()
  type: FindingMasterValueType;

  @ApiProperty()
  @AutoMap()
  value: string;

  @ApiPropertyOptional()
  @AutoMap()
  sortOrder: number;

  @ApiPropertyOptional()
  @AutoMap()
  active: boolean;
}
