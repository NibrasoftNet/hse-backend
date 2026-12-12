import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoryCompanyEntity } from 'src/category-company/entities/category-company.entity';
import { CategoryCompanyFactory } from './category-company.factory';
import { CategoryCompanySeedService } from './category-company-seed.service';

@Module({
  imports: [TypeOrmModule.forFeature([CategoryCompanyEntity])],
  providers: [CategoryCompanyFactory, CategoryCompanySeedService],
  exports: [CategoryCompanyFactory, CategoryCompanySeedService],
})
export class CategoryCompanySeedModule {}
