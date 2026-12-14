import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FindingsService } from './findings.service.js';
import { FindingsController } from './findings.controller.js';
import { FindingEntity } from './entities/finding.entity.js';
import { FindingCommentEntity } from './entities/finding-comment.entity.js';
import { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import { FindingTargetHistoryEntity } from './entities/finding-target-history.entity.js';
import { FindingCategoryEntity } from '../findings-categories/entities/finding-category.entity.js';
import { FileEntity } from '../files/entities/file.entity.js';
import { FindingAttachmentEntity } from './entities/finding-attachment.entity.js';
import { Member } from '../auth/entities/member.entity.js';
import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { FindingNotificationsService } from './finding-notifications.service.js';
import { FindingSerializationProfile } from './serialization/finding-serialization.profile.js';
import { UserSerializationProfile } from '../auth/serialization/user-serialization.profile.js';
import { AreaEntity } from '../admin/entities/area.entity.js';
import { ProjectMemberEntity } from '../projects/entities/project-member.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FindingEntity,
      FindingCommentEntity,
      FindingLifecycleEntity,
      FindingTargetHistoryEntity,
      FindingCategoryEntity,
      AreaEntity,
      FileEntity,
      FindingAttachmentEntity,
      Member,
      ProjectMemberEntity,
    ]),
    AccessModule,
    FilesModule,
    NotificationModule,
  ],
  controllers: [FindingsController],
  providers: [
    FindingsService,
    FindingNotificationsService,
    FindingSerializationProfile,
    UserSerializationProfile,
  ],
  exports: [FindingsService, FindingNotificationsService],
})
export class FindingsModule {}
