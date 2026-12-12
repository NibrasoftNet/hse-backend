import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AreaEntity } from '../admin/entities/area.entity.js';
import { FindingMasterValueEntity } from '../admin/entities/finding-master-value.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { MasterDataController } from './master-data.controller.js';
import { MasterDataService } from './master-data.service.js';
import { MasterDataSerializationProfile } from './master-data-serialization.profile.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AreaEntity,
      FindingMasterValueEntity,
      Organization,
    ]),
  ],
  controllers: [MasterDataController],
  providers: [MasterDataService, MasterDataSerializationProfile],
})
export class MasterDataModule {}
