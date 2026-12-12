import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { FindingCategoryType } from '../entities/finding-category.entity.js';

export class FindingCategoryDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  name: string;

  @ApiProperty()
  @AutoMap()
  slug: string;

  @ApiProperty({ enum: FindingCategoryType })
  @AutoMap()
  type: FindingCategoryType;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
parentId?: string | null;

  @ApiProperty()
  @AutoMap()
  active: boolean;

  @ApiProperty()
  @AutoMap()
  sortOrder: number;

  @ApiProperty()
  @AutoMap()
  createdAt: Date;

  @ApiProperty()
  @AutoMap()
  updatedAt: Date;
}
