import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FindingsLifecycleController } from './findings-lifecycle.controller.js';
import { FindingsLifecycleService } from './findings-lifecycle.service.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingLifecycleEntity } from './entities/finding-lifecycle.entity.js';
import { FindingLifecycleAttachmentEntity } from './entities/finding-lifecycle-attachment.entity.js';
import { FileEntity } from '../files/entities/file.entity.js';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { FindingsModule } from '../findings/findings.module.js';
import { FindingLifecycleSerializationProfile } from './serialization/finding-lifecycle-serialization.profile.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FindingEntity,
      FindingLifecycleEntity,
      FindingLifecycleAttachmentEntity,
      FileEntity,
    ]),
    AccessModule,
    FilesModule,
    FindingsModule,
  ],
  controllers: [FindingsLifecycleController],
  providers: [FindingsLifecycleService, FindingLifecycleSerializationProfile],
  exports: [FindingsLifecycleService],
})
export class FindingsLifecycleModule {}
