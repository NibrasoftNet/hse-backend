import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  FindingClassification,
  FindingStatus,
} from '../../findings/findings.enum.js';
import { FindingsReportColumn } from '../reports.constants.js';

function stringArray(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return undefined;
  return Array.isArray(value) ? value : [value];
}

export class FindingsReportQueryDto {
  @ApiPropertyOptional({
    description: 'Record number, place, type or finding text',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ enum: FindingStatus, isArray: true })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsEnum(FindingStatus, { each: true })
  status?: FindingStatus[];

  @ApiPropertyOptional({ enum: FindingClassification, isArray: true })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(2)
  @IsEnum(FindingClassification, { each: true })
  classification?: FindingClassification[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  projectId?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  areaId?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  categoryId?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  contractorId?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  observerId?: string;

  @ApiPropertyOptional({ example: '2026-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  findingDateFrom?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.999Z' })
  @IsOptional()
  @IsISO8601()
  findingDateTo?: string;

  @ApiPropertyOptional({ enum: FindingsReportColumn, isArray: true })
  @IsOptional()
  @Transform(({ value }) => stringArray(value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsEnum(FindingsReportColumn, { each: true })
  columns?: FindingsReportColumn[];
}

export class FindingsReportExportDto extends FindingsReportQueryDto {
  @ApiPropertyOptional({ enum: ['xlsx', 'pdf'], default: 'xlsx' })
  @IsEnum(['xlsx', 'pdf'])
  format: 'xlsx' | 'pdf';
}
