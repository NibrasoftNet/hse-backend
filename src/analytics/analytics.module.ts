import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { AccessModule } from '../access/access.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([FindingEntity]),
    AccessModule,
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
