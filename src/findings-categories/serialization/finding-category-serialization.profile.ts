import { Injectable } from '@nestjs/common';
import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { FindingCategoryEntity } from '../entities/finding-category.entity.js';
import { FindingCategoryDto } from './finding-category.dto.js';

@Injectable()
export class FindingCategorySerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, FindingCategoryEntity, FindingCategoryDto);
    };
  }
}
