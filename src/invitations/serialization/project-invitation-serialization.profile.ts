import { Injectable } from '@nestjs/common';
import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { ProjectInvitationEntity } from '../entities/project-invitation.entity.js';
import { ProjectInvitationDto } from '../dto/project-invitation.dto.js';

@Injectable()
export class ProjectInvitationSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, ProjectInvitationEntity, ProjectInvitationDto);
    };
  }
}
