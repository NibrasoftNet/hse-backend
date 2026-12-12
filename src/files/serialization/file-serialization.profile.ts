import { Injectable } from '@nestjs/common';

import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { FileEntity } from '../entities/file.entity.js';
import { FileDto } from '../dto/file.dto.js';

@Injectable()
export class FileSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, FileEntity, FileDto);
    };
  }
}
