import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import type { createAuth } from '../auth/create-auth.js';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import {
  ApiPaginationQuery,
  Paginate,
  type PaginateQuery,
} from 'nestjs-paginate';
import { adminUsersPaginationConfig } from './config/admin-users-pagination.config.js';
import { AdminUsersService } from './admin-users.service.js';
import {
  AdminUserQueryDto,
  CreateAdminUserDto,
  UpdateAdminUserDto,
} from './dto/admin-user.dto.js';

type AppSession = UserSession<ReturnType<typeof createAuth>>;

@ApiTags('Administration - Users')
@ApiBearerAuth('bearerAuth')
@OrgRoles([OrganizationRole.SUPERADMIN])
@Controller({ path: 'admin/users', version: '1' })
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list(@Query() query: AdminUserQueryDto) {
    return this.users.list(query);
  }

  @Get('paginated')
  @ApiPaginationQuery(adminUsersPaginationConfig)
  @ApiOkResponse({ description: 'Paginated organization membership records.' })
  listPaginated(
    @Paginate() query: PaginateQuery,
    @Query() filters: AdminUserQueryDto,
  ) {
    return this.users.listPaginated(query, filters.organizationId);
  }

  @Post()
  create(
    @Body() dto: CreateAdminUserDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.users.create(dto, session.user.id, request.originalUrl);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.users.get(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminUserDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.users.update(id, dto, session.user.id, request.originalUrl);
  }

  @Post(':id/activate')
  activate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.users.setActive(id, true, session.user.id, request.originalUrl);
  }

  @Post(':id/deactivate')
  deactivate(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ) {
    return this.users.setActive(
      id,
      false,
      session.user.id,
      request.originalUrl,
    );
  }
}
