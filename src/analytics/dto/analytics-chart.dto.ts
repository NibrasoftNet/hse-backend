import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AnalyticsChartRowDto {
  @ApiProperty()
  status: string;

  @ApiProperty()
  findingType: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  areaName?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  categoryName?: string | null;

  @ApiProperty()
  count: string;
}

export class AnalyticsChartDto {
  @ApiProperty({ type: AnalyticsChartRowDto, isArray: true })
  breakdown: AnalyticsChartRowDto[];
}
