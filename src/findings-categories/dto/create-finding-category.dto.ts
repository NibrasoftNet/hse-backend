import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsInt,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { FindingCategoryType } from '../entities/finding-category.entity.js';

export class CreateFindingCategoryDto {
  @ApiProperty()
  @IsString()
  @AutoMap()
  name: string;

  @ApiProperty()
  @IsString()
  @AutoMap()
  slug: string;

  @ApiProperty({ enum: FindingCategoryType })
  @IsEnum(FindingCategoryType)
  @AutoMap()
  type: FindingCategoryType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  @AutoMap()
  parentId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @AutoMap()
  active?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @AutoMap()
  sortOrder?: number;
}
