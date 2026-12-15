import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Post,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';
import type { Response } from 'express';
import type { AppSession } from '../access/access-context.service.js';
import { AccessContextService } from '../access/access-context.service.js';
import { ReportsService, type GeneratedReport } from './reports.service.js';
import { ReportsInsightsService } from './reports-insights.service.js';
import { ReportInsightKind } from './report-data.types.js';
import {
  FindingsReportExportDto,
  FindingsReportQueryDto,
} from './dto/findings-report-query.dto.js';
import {
  FindingsInsightsExportDto,
  FindingsInsightsQueryDto,
} from './dto/findings-insights-query.dto.js';

@ApiTags('Reports & Exports')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly insightsService: ReportsInsightsService,
    private readonly accessContext: AccessContextService,
  ) {}

  @Post('findings/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Preview a scoped findings-register report before downloading it',
  })
  @ApiBody({ type: FindingsReportQueryDto })
  async previewFindings(
    @Body() query: FindingsReportQueryDto,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    return this.reportsService.previewFindings(query, access);
  }

  @Post('findings/export')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Download the scoped findings register as a real XLSX or PDF file',
  })
  @ApiBody({ type: FindingsReportExportDto })
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/pdf',
  )
  async exportFindings(
    @Body() query: FindingsReportExportDto,
    @Session() session: AppSession,
    @Res() response: Response,
  ): Promise<void> {
    const access = await this.accessContext.fromSession(session);
    const report = await this.reportsService.exportFindings(
      query,
      access,
      '/api/v1/reports/findings/export',
    );
    this.sendReport(response, report);
  }

  @Get('findings/:id/official-record.pdf')
  @ApiOperation({
    summary:
      'Download the official HSE Finding Record PDF with applicable signatures and conditional sections',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'Official finding record PDF' })
  async exportOfficialFindingRecord(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Res() response: Response,
  ): Promise<void> {
    const access = await this.accessContext.fromSession(session);
    const report = await this.reportsService.exportOfficialFindingRecord(
      id,
      access,
      '/api/v1/reports/findings/:id/official-record.pdf',
    );
    this.sendReport(response, report);
  }

  @Post('insights/:kind/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Preview a Management Summary, Executive Dashboard, or Monthly HSE report',
  })
  @ApiBody({ type: FindingsInsightsQueryDto })
  async previewInsights(
    @Param('kind', new ParseEnumPipe(ReportInsightKind))
    kind: ReportInsightKind,
    @Body() query: FindingsInsightsQueryDto,
    @Session() session: AppSession,
  ) {
    const access = await this.accessContext.fromSession(session);
    return this.insightsService.preview(kind, query, access);
  }

  @Post('insights/:kind/export')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Download a Management, Executive, or Monthly HSE report',
  })
  @ApiBody({ type: FindingsInsightsExportDto })
  @ApiProduces(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/pdf',
  )
  async exportInsights(
    @Param('kind', new ParseEnumPipe(ReportInsightKind))
    kind: ReportInsightKind,
    @Body() query: FindingsInsightsExportDto,
    @Session() session: AppSession,
    @Res() response: Response,
  ): Promise<void> {
    const access = await this.accessContext.fromSession(session);
    const report = await this.insightsService.export(
      kind,
      query,
      access,
      '/api/v1/reports/insights/:kind/export',
    );
    this.sendReport(response, report);
  }

  private sendReport(response: Response, report: GeneratedReport): void {
    response
      .status(200)
      .set({
        'Content-Type': report.contentType,
        'Content-Length': report.buffer.length,
        'Content-Disposition': `attachment; filename="${report.filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(report.buffer);
  }
}
