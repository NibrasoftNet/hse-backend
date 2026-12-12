import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';

export class AreaDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  name: string;

  @ApiProperty()
  @AutoMap()
  projectId: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  parentId?: string | null;

  @ApiPropertyOptional({ type: () => AreaDto })
  @AutoMap(() => AreaDto)
  parent?: AreaDto | null;

  @ApiProperty()
  @AutoMap()
  active: boolean;

  @ApiProperty()
  @AutoMap()
  sortOrder: number;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @AutoMap()
  latitude?: number | null;

  @ApiPropertyOptional({ nullable: true, type: Number })
  @AutoMap()
  longitude?: number | null;
}
