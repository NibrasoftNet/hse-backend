import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import {
  ApiPaginationQuery,
  Paginate,
  type PaginateQuery,
} from 'nestjs-paginate';
import type { createAuth } from '../auth/create-auth.js';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import { adminOrganizationsPaginationConfig } from './config/admin-organizations-pagination.config.js';
import { AdminOrganizationsService } from './admin-organizations.service.js';
import {
  CreateAdminOrganizationDto,
  UpdateAdminOrganizationDto,
} from './dto/admin-organization.dto.js';

type AppSession = UserSession<ReturnType<typeof createAuth>>;

@ApiTags('Administration - Organizations')
@ApiBearerAuth('bearerAuth')
@OrgRoles([OrganizationRole.SUPERADMIN])
@Controller({ path: 'admin/organizations', version: '1' })
export class AdminOrganizationsController {
  constructor(private readonly organizations: AdminOrganizationsService) {}

  @Get()
  list() {
    return this.organizations.findAll();
  }

  @Get('paginated')
  @ApiPaginationQuery(adminOrganizationsPaginationConfig)
  @ApiOkResponse({ description: 'Paginated platform organization records.' })
  listPaginated(@Paginate() query: PaginateQuery) {
    return this.organizations.findAllPaginated(query);
  }

  @Post()
  create(
    @Body() dto: CreateAdminOrganizationDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.organizations.create(dto, session.user.id, request.originalUrl);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.organizations.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminOrganizationDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.organizations.update(id, dto, session.user.id, request.originalUrl);
  }

  @Post(':id/activate')
  activate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.organizations.setActive(id, true, session.user.id, request.originalUrl);
  }

  @Post(':id/deactivate')
  deactivate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.organizations.setActive(id, false, session.user.id, request.originalUrl);
  }
}
