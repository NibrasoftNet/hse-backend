import { Injectable } from '@nestjs/common';
import { createMap, MappingProfile } from '@automapper/core';
import type { Mapper } from '@automapper/core';
import { AutomapperProfile, InjectMapper } from '@automapper/nestjs';
import { AreaEntity } from '../admin/entities/area.entity.js';
import { FindingMasterValueEntity } from '../admin/entities/finding-master-value.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { AreaDto } from './dto/area.dto.js';
import { FindingMasterValueDto } from './dto/finding-master-value.dto.js';
import { ContractorOptionDto } from './dto/contractor-option.dto.js';

@Injectable()
export class MasterDataSerializationProfile extends AutomapperProfile {
  constructor(@InjectMapper() mapper: Mapper) {
    super(mapper);
  }

  override get profile(): MappingProfile {
    return (mapper) => {
      createMap(mapper, AreaEntity, AreaDto);
      createMap(mapper, FindingMasterValueEntity, FindingMasterValueDto);
      createMap(mapper, Organization, ContractorOptionDto);
    };
  }
}
