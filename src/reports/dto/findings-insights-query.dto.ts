import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, Matches } from 'class-validator';
import { FindingsReportQueryDto } from './findings-report-query.dto.js';

export class FindingsInsightsQueryDto extends FindingsReportQueryDto {
  @ApiPropertyOptional({
    example: '2026-12',
    description: 'Required for the Monthly HSE Report; Qatar calendar month.',
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'month must use the YYYY-MM format.',
  })
  month?: string;
}

export class FindingsInsightsExportDto extends FindingsInsightsQueryDto {
  @ApiPropertyOptional({ enum: ['xlsx', 'pdf'], default: 'pdf' })
  @IsEnum(['xlsx', 'pdf'])
  format: 'xlsx' | 'pdf';
}
