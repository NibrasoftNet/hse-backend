import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileEntity } from '../../../files/entities/file.entity';
import { UserTenantEntity } from 'src/users-tenant/entities/user-tenant.entity';
import { CompanyEntity } from 'src/company/entities/company.entity';
import { CategoryCompanyEntity } from 'src/category-company/entities/category-company.entity';
import { AddressEntity } from 'src/address/entities/address.entity';
import { AddressFactory } from '../address/address.factory';
import { CompanySeedService } from './company-seed.service';
import { CompanyFactory } from './company.factory';

import { TenantFactory } from '../tenant/tenant.factory';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CompanyEntity,
      UserTenantEntity,
      FileEntity,
      CategoryCompanyEntity,
      AddressEntity,
    ]),
  ],
  providers: [
    CompanySeedService,
    CompanyFactory,
    AddressFactory,
    TenantFactory,
  ],
  exports: [CompanySeedService, CompanyFactory],
})
export class CompanySeedModule {}
