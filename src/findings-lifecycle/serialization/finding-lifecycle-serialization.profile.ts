import { Injectable } from '@nestjs/common';
import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { FindingLifecycleEntity } from '../entities/finding-lifecycle.entity.js';
import { FindingLifecycleAttachmentEntity } from '../entities/finding-lifecycle-attachment.entity.js';
import { FindingLifecycleDto } from '../dto/finding-lifecycle.dto.js';
import { FindingLifecycleAttachmentDto } from '../dto/finding-lifecycle-attachment.dto.js';

@Injectable()
export class FindingLifecycleSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(
        mapper,
        FindingLifecycleAttachmentEntity,
        FindingLifecycleAttachmentDto,
      );
      createMap(mapper, FindingLifecycleEntity, FindingLifecycleDto);
    };
  }
}
