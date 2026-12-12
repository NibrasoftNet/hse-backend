import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { EntityHelperDto } from '@/utils/dtos/entity-helper.dto.js';

export class ProjectDto extends EntityHelperDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
description?: string | null;

  @ApiProperty()
  @AutoMap()
  active: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
location?: string | null;

  @ApiProperty()
  @AutoMap()
  clientId: string;

  @ApiProperty()
  @AutoMap()
  contractorId: string;
}
