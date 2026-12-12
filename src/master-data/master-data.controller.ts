import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import { AreaEntity } from '../admin/entities/area.entity.js';
import {
  FindingMasterValueEntity,
  FindingMasterValueType,
} from '../admin/entities/finding-master-value.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { MasterDataService } from './master-data.service.js';
import { AreaDto } from './dto/area.dto.js';
import { FindingMasterValueDto } from './dto/finding-master-value.dto.js';
import { ContractorOptionDto } from './dto/contractor-option.dto.js';

@ApiTags('Master Data')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'master-data', version: '1' })
export class MasterDataController {
  constructor(
    private readonly masterDataService: MasterDataService,
    @InjectMapper() private readonly mapper: Mapper,
  ) {}

  @Get('areas')
  @ApiOperation({
    summary: 'List the active site areas and sub areas for the finding forms',
  })
  @ApiOkResponse({ type: AreaDto, isArray: true })
  async listAreas(): Promise<AreaDto[]> {
    const areas = await this.masterDataService.listAreas();
    return this.mapper.mapArray(areas, AreaEntity, AreaDto);
  }

  @Get('values')
  @ApiOperation({
    summary: 'List the active master values such as finding types and consequences',
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: FindingMasterValueType,
    description: 'Restrict the list to one group of values',
  })
  @ApiOkResponse({ type: FindingMasterValueDto, isArray: true })
  async listValues(
    @Query('type') type?: FindingMasterValueType,
  ): Promise<FindingMasterValueDto[]> {
    const values = await this.masterDataService.listValues(type);
    return this.mapper.mapArray(
      values,
      FindingMasterValueEntity,
      FindingMasterValueDto,
    );
  }

  @Get('contractors')
  @ApiOperation({
    summary: 'List the contractor organizations an external finding can be assigned to',
  })
  @ApiOkResponse({ type: ContractorOptionDto, isArray: true })
  async listContractors(): Promise<ContractorOptionDto[]> {
    const contractors = await this.masterDataService.listContractors();
    return this.mapper.mapArray(
      contractors,
      Organization,
      ContractorOptionDto,
    );
  }
}
