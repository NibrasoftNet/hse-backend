import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailModule } from '../mail/mail.module.js';
import { Member } from '../auth/entities/member.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { ProjectEntity } from '../projects/entities/project.entity.js';
import { ProjectMemberEntity } from '../projects/entities/project-member.entity.js';
import { ProjectInvitationEntity } from './entities/project-invitation.entity.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';
import { ProjectInvitationSerializationProfile } from './serialization/project-invitation-serialization.profile.js';

@Module({
  imports: [
    MailModule,
    TypeOrmModule.forFeature([
      ProjectInvitationEntity,
      ProjectMemberEntity,
      ProjectEntity,
      Organization,
      Member,
      User,
    ]),
  ],
  controllers: [InvitationsController],
  providers: [InvitationsService, ProjectInvitationSerializationProfile],
  exports: [InvitationsService],
})
export class InvitationsModule {}
