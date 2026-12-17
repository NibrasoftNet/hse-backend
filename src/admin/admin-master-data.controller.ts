import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiPaginationQuery,
  Paginate,
  type PaginateQuery,
} from 'nestjs-paginate';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import type { AppSession } from '../access/access-context.service.js';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import { FindingMasterValueType } from './entities/finding-master-value.entity.js';
import { AreaDto } from '../master-data/dto/area.dto.js';
import { FindingMasterValueDto } from '../master-data/dto/finding-master-value.dto.js';
import { AdminMasterDataService } from './admin-master-data.service.js';
import { areasPaginationConfig } from './config/areas-pagination.config.js';
import { masterValuesPaginationConfig } from './config/master-values-pagination.config.js';
import {
  CreateAreaDto,
  CreateMasterValueDto,
  UpdateAreaDto,
  UpdateMasterValueDto,
} from './dto/master-data-admin.dto.js';

@ApiTags('Administration - Master Data')
@ApiBearerAuth('bearerAuth')
@OrgRoles([OrganizationRole.SUPERADMIN])
@Controller({ path: 'admin', version: '1' })
export class AdminMasterDataController {
  constructor(private readonly data: AdminMasterDataService) {}

  @Get('areas')
  @ApiOperation({
    summary: 'List all Areas, including inactive values, for Super Admin',
  })
  @ApiOkResponse({ type: AreaDto, isArray: true })
  listAreas() {
    return this.data.listAreas();
  }
  @Get('areas/paginated')
  @ApiPaginationQuery(areasPaginationConfig)
  @ApiOperation({
    summary: 'List Areas, including inactive values, using pagination',
  })
  listAreasPaginated(@Paginate() query: PaginateQuery) {
    return this.data.listAreasPaginated(query);
  }
  @Get('areas/:id')
  @ApiOperation({ summary: 'Read an Area and its parent link' })
  @ApiOkResponse({ type: AreaDto })
  getArea(@Param('id') id: string) {
    return this.data.getArea(id);
  }
  @Post('areas')
  @ApiOperation({ summary: 'Create an Area, Sub-area, or Sub-sub-area' })
  @ApiOkResponse({ type: AreaDto })
  createArea(
    @Body() dto: CreateAreaDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.createArea(dto, s.user.id, r.originalUrl);
  }
  @Patch('areas/:id')
  @ApiOperation({
    summary: 'Update an Area, including its coordinates and parent',
  })
  @ApiOkResponse({ type: AreaDto })
  updateArea(
    @Param('id') id: string,
    @Body() dto: UpdateAreaDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.updateArea(id, dto, s.user.id, r.originalUrl);
  }
  @Delete('areas/:id')
  @ApiOperation({ summary: 'Delete an unused leaf Area' })
  deleteArea(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.deleteArea(id, s.user.id, r.originalUrl);
  }
  @Post('areas/:id/activate')
  @ApiOperation({ summary: 'Activate an Area under an active parent' })
  @ApiOkResponse({ type: AreaDto })
  activateArea(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setAreaActive(id, true, s.user.id, r.originalUrl);
  }
  @Post('areas/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate an Area and its descendants' })
  @ApiOkResponse({ type: AreaDto })
  deactivateArea(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setAreaActive(id, false, s.user.id, r.originalUrl);
  }

  @Get('master-values/:type')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'List values for a finding master-data type' })
  @ApiOkResponse({ type: FindingMasterValueDto, isArray: true })
  listMasterValues(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
  ) {
    return this.data.listMasterValues(type);
  }

  @Get('master-values/:type/paginated')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiPaginationQuery(masterValuesPaginationConfig)
  @ApiOperation({
    summary: 'List values for a finding master-data type using pagination',
  })
  listMasterValuesPaginated(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Paginate() query: PaginateQuery,
  ) {
    return this.data.listMasterValuesPaginated(type, query);
  }

  @Post('master-values/:type')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'Create a finding master-data value' })
  @ApiCreatedResponse({ type: FindingMasterValueDto })
  createMasterValue(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Body() dto: CreateMasterValueDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.createMasterValue(type, dto, s.user.id, r.originalUrl);
  }

  @Patch('master-values/:type/:id')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'Update a finding master-data value' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  updateMasterValue(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Param('id') id: string,
    @Body() dto: UpdateMasterValueDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.updateMasterValue(id, type, dto, s.user.id, r.originalUrl);
  }

  @Delete('master-values/:type/:id')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'Delete an unused finding master-data value' })
  deleteMasterValue(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.deleteMasterValue(id, type, s.user.id, r.originalUrl);
  }

  @Post('master-values/:type/:id/activate')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'Activate a finding master-data value' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  activateMasterValue(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setMasterValueActive(
      id,
      type,
      true,
      s.user.id,
      r.originalUrl,
    );
  }

  @Post('master-values/:type/:id/deactivate')
  @ApiParam({ name: 'type', enum: FindingMasterValueType })
  @ApiOperation({ summary: 'Deactivate a finding master-data value' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  deactivateMasterValue(
    @Param('type', new ParseEnumPipe(FindingMasterValueType))
    type: FindingMasterValueType,
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setMasterValueActive(
      id,
      type,
      false,
      s.user.id,
      r.originalUrl,
    );
  }
}
