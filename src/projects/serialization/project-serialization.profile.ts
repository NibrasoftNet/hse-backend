import { Injectable } from '@nestjs/common';
import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { ProjectEntity } from '../entities/project.entity.js';
import { ProjectDto } from '../dto/project.dto.js';

@Injectable()
export class ProjectSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, ProjectEntity, ProjectDto);
    };
  }
}
