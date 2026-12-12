import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantFactory } from './tenant.factory';
import { FileEntity } from '../../../files/entities/file.entity';
import { UserTenantEntity } from 'src/users-tenant/entities/user-tenant.entity';
import { TenantSeedService } from './tenant-seed.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserTenantEntity, FileEntity])],
  providers: [TenantSeedService, TenantFactory],
  exports: [TenantSeedService, TenantFactory],
})
export class TenantSeedModule {}
