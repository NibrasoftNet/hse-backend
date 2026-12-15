import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import { FindingTargetHistoryEntity } from '../findings/entities/finding-target-history.entity.js';
import { DocumentControlEntity } from '../admin/entities/document-control.entity.js';
import { AccessModule } from '../access/access.module.js';
import { AuditModule } from '../admin/audit.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { ReportsInsightsService } from './reports-insights.service.js';
import { FindingsExcelGenerator } from './generators/findings-excel.generator.js';
import { FindingsPdfGenerator } from './generators/findings-pdf.generator.js';
import { OfficialFindingPdfGenerator } from './generators/official-finding-pdf.generator.js';
import { InsightsExcelGenerator } from './generators/insights-excel.generator.js';
import { InsightsPdfGenerator } from './generators/insights-pdf.generator.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FindingEntity,
      FindingLifecycleEntity,
      FindingTargetHistoryEntity,
      DocumentControlEntity,
    ]),
    AccessModule,
    AuditModule,
  ],
  controllers: [ReportsController],
  providers: [
    ReportsService,
    ReportsInsightsService,
    FindingsExcelGenerator,
    FindingsPdfGenerator,
    OfficialFindingPdfGenerator,
    InsightsExcelGenerator,
    InsightsPdfGenerator,
  ],
  exports: [ReportsService, ReportsInsightsService],
})
export class ReportsModule {}
