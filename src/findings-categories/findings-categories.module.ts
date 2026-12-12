import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FindingsCategoriesController } from './findings-categories.controller.js';
import { FindingsCategoriesService } from './findings-categories.service.js';
import { AuditModule } from '../admin/audit.module.js';
import { FindingCategorySerializationProfile } from './serialization/finding-category-serialization.profile.js';
import { FindingCategoryEntity } from "@/findings-categories/entities/finding-category.entity.js";

@Module({
  imports: [AuditModule, TypeOrmModule.forFeature([FindingCategoryEntity])],
  controllers: [FindingsCategoriesController],
  providers: [FindingsCategoriesService, FindingCategorySerializationProfile],
  exports: [FindingsCategoriesService],
})
export class FindingsCategoriesModule {}
