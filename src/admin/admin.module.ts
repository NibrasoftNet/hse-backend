import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { Session } from '../auth/entities/session.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { AreaEntity } from './entities/area.entity.js';
import { FindingMasterValueEntity } from './entities/finding-master-value.entity.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { ProjectEntity } from '../projects/entities/project.entity.js';
import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersService } from './admin-users.service.js';
import { AdminOrganizationsController } from './admin-organizations.controller.js';
import { AdminOrganizationsService } from './admin-organizations.service.js';
import { AdminMasterDataController } from './admin-master-data.controller.js';
import { AdminMasterDataService } from './admin-master-data.service.js';
import { AuditModule } from './audit.module.js';

@Module({
  imports: [
    AuditModule,
    TypeOrmModule.forFeature([
      User,
      Organization,
      Member,
      Session,
      AreaEntity,
      FindingMasterValueEntity,
      FindingEntity,
      ProjectEntity,
    ]),
  ],
  controllers: [
    AdminUsersController,
    AdminOrganizationsController,
    AdminMasterDataController,
  ],
  providers: [
    AdminUsersService,
    AdminOrganizationsService,
    AdminMasterDataService,
  ],
})
export class AdminModule {}
