import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from '../auth/entities/organization.entity.js';
import { ProjectEntity } from './entities/project.entity.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';
import { AccessModule } from '../access/access.module.js';
import { ProjectSerializationProfile } from './serialization/project-serialization.profile.js';

@Module({
  imports: [
    AccessModule,
    TypeOrmModule.forFeature([ProjectEntity, Organization]),
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectSerializationProfile],
  exports: [ProjectsService],
})
export class ProjectsModule {}
