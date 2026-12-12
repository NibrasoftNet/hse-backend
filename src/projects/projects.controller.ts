import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginationQuery, Paginate, type PaginateQuery } from 'nestjs-paginate';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import { AccessContextService } from '../access/access-context.service.js';
import type { AppSession } from '../access/access-context.service.js';
import {
  ALL_ORGANIZATION_ACCESS_ROLES,
  OrganizationRole,
} from '../auth/organization/organization.constants.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { ProjectDto } from './dto/project.dto.js';
import { ProjectEntity } from './entities/project.entity.js';
import { PaginatedDto } from '../utils/serialization/paginated.dto.js';
import { projectsPaginationConfig } from './config/projects-pagination.config.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('Projects')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    @InjectMapper() private readonly mapper: Mapper,
    private readonly accessContext: AccessContextService,
  ) {}

  @Post()
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a project (SUPERADMIN only)' })
  @ApiCreatedResponse({ type: ProjectDto })
  @ApiResponse({ status: 403, description: 'SUPERADMIN role is required.' })
  async create(@Body() dto: CreateProjectDto): Promise<ProjectDto> {
    const entity = await this.projectsService.create(dto);
    return this.mapper.map(entity, ProjectEntity, ProjectDto);
  }

  @Get()
  @OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
  @ApiOperation({ summary: 'List projects for organization members' })
  @ApiOkResponse({ type: [ProjectDto] })
  async findAll(@Session() session: AppSession): Promise<ProjectDto[]> {
    const context = await this.accessContext.fromSession(session);
    const entities = await this.projectsService.findAll(context);
    return this.mapper.mapArray(entities, ProjectEntity, ProjectDto);
  }

  @Get('paginated')
  @OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
  @ApiPaginationQuery(projectsPaginationConfig)
  @ApiOperation({ summary: 'List accessible projects using pagination' })
  @ApiOkResponse({ type: PaginatedDto })
  async findAllPaginated(
    @Paginate() query: PaginateQuery,
    @Session() session: AppSession,
  ) {
    const context = await this.accessContext.fromSession(session);
    const projects = await this.projectsService.findAllPaginated(query, context);
    return new PaginatedDto(this.mapper, projects, ProjectEntity, ProjectDto);
  }

  @Get(':id')
  @OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
  @ApiOperation({ summary: 'Get a project by ID' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiResponse({ status: 404, description: 'Project not found.' })
  async findOne(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<ProjectDto> {
    const context = await this.accessContext.fromSession(session);
    const entity = await this.projectsService.findOne(id, context);
    return this.mapper.map(entity, ProjectEntity, ProjectDto);
  }

  @Put(':id')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiOperation({ summary: 'Update a project (SUPERADMIN only)' })
  @ApiOkResponse({ type: ProjectDto })
  @ApiResponse({ status: 403, description: 'SUPERADMIN role is required.' })
  @ApiResponse({ status: 404, description: 'Project not found.' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @Session() session: AppSession,
  ): Promise<ProjectDto> {
    const context = await this.accessContext.fromSession(session);
    const entity = await this.projectsService.update(id, dto, context);
    return this.mapper.map(entity, ProjectEntity, ProjectDto);
  }

  @Delete(':id')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a project (SUPERADMIN only)' })
  @ApiResponse({ status: 403, description: 'SUPERADMIN role is required.' })
  @ApiResponse({ status: 404, description: 'Project not found.' })
  async remove(
    @Param('id') id: string,
    @Session() session: AppSession,
  ): Promise<void> {
    const context = await this.accessContext.fromSession(session);
    return this.projectsService.remove(id, context);
  }
}
