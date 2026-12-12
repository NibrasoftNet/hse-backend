import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginationQuery, Paginate, type PaginateQuery } from 'nestjs-paginate';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import type { AppSession } from '../access/access-context.service.js';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import { AreaDto } from '../master-data/dto/area.dto.js';
import { FindingMasterValueDto } from '../master-data/dto/finding-master-value.dto.js';
import { AdminMasterDataService } from './admin-master-data.service.js';
import { areasPaginationConfig } from './config/areas-pagination.config.js';
import { projectPhasesPaginationConfig } from './config/project-phases-pagination.config.js';
import {
  CreateAreaDto,
  CreateProjectPhaseDto,
  UpdateAreaDto,
  UpdateProjectPhaseDto,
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
  @ApiOperation({ summary: 'List Areas, including inactive values, using pagination' })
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

  @Get('project-phases')
  @ApiOperation({
    summary: 'List all Project Phases, including inactive values',
  })
  @ApiOkResponse({ type: FindingMasterValueDto, isArray: true })
  listPhases() {
    return this.data.listProjectPhases();
  }
  @Get('project-phases/paginated')
  @ApiPaginationQuery(projectPhasesPaginationConfig)
  @ApiOperation({ summary: 'List Project Phases, including inactive values, using pagination' })
  listPhasesPaginated(@Paginate() query: PaginateQuery) {
    return this.data.listProjectPhasesPaginated(query);
  }
  @Post('project-phases')
  @ApiOperation({ summary: 'Create a Project Phase' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  createPhase(
    @Body() dto: CreateProjectPhaseDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.createProjectPhase(dto, s.user.id, r.originalUrl);
  }
  @Patch('project-phases/:id')
  @ApiOperation({ summary: 'Update a Project Phase' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  updatePhase(
    @Param('id') id: string,
    @Body() dto: UpdateProjectPhaseDto,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.updateProjectPhase(id, dto, s.user.id, r.originalUrl);
  }
  @Delete('project-phases/:id')
  @ApiOperation({ summary: 'Delete an unused Project Phase' })
  deletePhase(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.deleteProjectPhase(id, s.user.id, r.originalUrl);
  }
  @Post('project-phases/:id/activate')
  @ApiOperation({ summary: 'Activate a Project Phase' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  activatePhase(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setProjectPhaseActive(id, true, s.user.id, r.originalUrl);
  }
  @Post('project-phases/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a Project Phase' })
  @ApiOkResponse({ type: FindingMasterValueDto })
  deactivatePhase(
    @Param('id') id: string,
    @Session() s: AppSession,
    @Req() r: Request,
  ) {
    return this.data.setProjectPhaseActive(id, false, s.user.id, r.originalUrl);
  }
}
