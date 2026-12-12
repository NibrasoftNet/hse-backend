import {
  Body,
  Controller,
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
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import type { AppSession } from '../access/access-context.service.js';
import { FindingsCategoriesService } from './findings-categories.service.js';
import { CreateFindingCategoryDto } from './dto/create-finding-category.dto.js';
import { UpdateFindingCategoryDto } from './dto/update-finding-category.dto.js';
import { FindingCategoryDto } from './serialization/finding-category.dto.js';
import { FindingCategoryEntity } from './entities/finding-category.entity.js';
import { PaginatedDto } from '../utils/serialization/paginated.dto.js';
import { categoriesPaginationConfig } from './config/categories-pagination.config.js';

@ApiTags('Findings - Categories')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'findings/categories', version: '1' })
export class FindingsCategoriesController {
  constructor(
    private readonly categoriesService: FindingsCategoriesService,
    @InjectMapper() private readonly mapper: Mapper,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all finding categories and subcategories (Accessible to all authenticated users)' })
  @ApiOkResponse({ type: FindingCategoryDto, isArray: true })
  async list(): Promise<FindingCategoryDto[]> {
    const categories = await this.categoriesService.list();
    return this.mapper.mapArray(
      categories,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }

  @Get('paginated')
  @ApiPaginationQuery(categoriesPaginationConfig)
  @ApiOperation({ summary: 'List finding categories and subcategories using pagination' })
  @ApiOkResponse({ type: PaginatedDto })
  async listPaginated(@Paginate() query: PaginateQuery) {
    const rows = await this.categoriesService.listPaginated(query);
    return new PaginatedDto(this.mapper, rows, FindingCategoryEntity, FindingCategoryDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a finding category by ID (Accessible to all authenticated users)' })
  @ApiOkResponse({ type: FindingCategoryDto })
  async get(@Param('id') id: string): Promise<FindingCategoryDto> {
    const category = await this.categoriesService.findOne(id);
    return this.mapper.map(
      category,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }

  @Post()
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiOperation({ summary: 'Create a finding category or subcategory (SUPERADMIN only)' })
  @ApiOkResponse({ type: FindingCategoryDto })
  async create(
    @Body() dto: CreateFindingCategoryDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<FindingCategoryDto> {
    const category = await this.categoriesService.create(
      dto,
      session.user.id,
      request.originalUrl,
    );
    return this.mapper.map(
      category,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }

  @Patch(':id')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiOperation({ summary: 'Update a finding category (SUPERADMIN only)' })
  @ApiOkResponse({ type: FindingCategoryDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateFindingCategoryDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<FindingCategoryDto> {
    const category = await this.categoriesService.update(
      id,
      dto,
      session.user.id,
      request.originalUrl,
    );
    return this.mapper.map(
      category,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }

  @Post(':id/activate')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiOperation({ summary: 'Activate a finding category (SUPERADMIN only)' })
  @ApiOkResponse({ type: FindingCategoryDto })
  async activate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<FindingCategoryDto> {
    const category = await this.categoriesService.setActive(
      id,
      true,
      session.user.id,
      request.originalUrl,
    );
    return this.mapper.map(
      category,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }

  @Post(':id/deactivate')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiOperation({ summary: 'Deactivate a finding category (SUPERADMIN only)' })
  @ApiOkResponse({ type: FindingCategoryDto })
  async deactivate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<FindingCategoryDto> {
    const category = await this.categoriesService.setActive(
      id,
      false,
      session.user.id,
      request.originalUrl,
    );
    return this.mapper.map(
      category,
      FindingCategoryEntity,
      FindingCategoryDto,
    );
  }
}
