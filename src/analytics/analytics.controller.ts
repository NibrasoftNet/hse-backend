import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';
import type { AppSession } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { AnalyticsService } from './analytics.service.js';
import { AnalyticsQueryDto } from './dto/analytics-query.dto.js';
import { AnalyticsKpiDto } from './dto/analytics-kpi.dto.js';
import { AnalyticsChartDto } from './dto/analytics-chart.dto.js';

@ApiTags('Analytics & Dashboards')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly accessContext: AccessContextService,
  ) {}

  @Get('kpis')
  @ApiOperation({
    summary: 'Get scoped HSE finding KPI metrics for dashboards',
  })
  @ApiOkResponse({ type: AnalyticsKpiDto })
  async getKpis(
    @Query() query: AnalyticsQueryDto,
    @Session() session: AppSession,
  ): Promise<AnalyticsKpiDto> {
    const access = await this.accessContext.fromSession(session);
    return this.analyticsService.getKpis(query, access);
  }

  @Get('charts')
  @ApiOperation({
    summary: 'Get scoped HSE finding chart breakdown data for dashboards',
  })
  @ApiOkResponse({ type: AnalyticsChartDto })
  async getCharts(
    @Query() query: AnalyticsQueryDto,
    @Session() session: AppSession,
  ): Promise<AnalyticsChartDto> {
    const access = await this.accessContext.fromSession(session);
    return this.analyticsService.getCharts(query, access);
  }
}
