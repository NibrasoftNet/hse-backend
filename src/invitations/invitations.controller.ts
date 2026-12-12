import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginationQuery, Paginate, type PaginateQuery } from 'nestjs-paginate';
import {
  AllowAnonymous,
  OrgRoles,
  Session,
} from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/create-auth.js';
import type { Request } from 'express';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import { OrganizationRole } from '../auth/organization/organization.constants.js';
import { AcceptProjectInvitationDto } from './dto/accept-project-invitation.dto.js';
import { CreateProjectInvitationDto } from './dto/create-project-invitation.dto.js';
import { ProjectInvitationDto } from './dto/project-invitation.dto.js';
import { ProjectInvitationEntity } from './entities/project-invitation.entity.js';
import { InvitationsService } from './invitations.service.js';
import { PaginatedDto } from '../utils/serialization/paginated.dto.js';
import { invitationsPaginationConfig } from './config/invitations-pagination.config.js';

type AppSession = UserSession<ReturnType<typeof createAuth>>;

@ApiTags('Project invitations')
@Controller({ path: 'invitations', version: '1' })
export class InvitationsController {
  constructor(
    private readonly invitationsService: InvitationsService,
    @InjectMapper() private readonly mapper: Mapper,
  ) {}

  @Post()
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    summary:
      'Invite a user by email to an organization and one or more projects (SUPERADMIN only)',
  })
  @ApiCreatedResponse({ type: ProjectInvitationDto })
  @ApiResponse({ status: 403, description: 'SUPERADMIN role is required.' })
  async create(
    @Body() dto: CreateProjectInvitationDto,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<{ invitation: ProjectInvitationDto; acceptUrl: string; emailSent: boolean }> {
    const result = await this.invitationsService.createInvitation(
      dto,
      session.user.id,
      request.originalUrl,
    );
    return {
      acceptUrl: result.acceptUrl,
      emailSent: result.emailSent,
      invitation: this.mapper.map(result.invitation, ProjectInvitationEntity, ProjectInvitationDto),
    };
  }

  @Get()
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({ summary: 'List project invitations (SUPERADMIN only)' })
  @ApiOkResponse({ type: [ProjectInvitationDto] })
  async findAll(): Promise<ProjectInvitationDto[]> {
    const entities = await this.invitationsService.findAll();
    return this.mapper.mapArray(entities, ProjectInvitationEntity, ProjectInvitationDto);
  }

  @Get('paginated')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiBearerAuth('bearerAuth')
  @ApiPaginationQuery(invitationsPaginationConfig)
  @ApiOperation({ summary: 'List project invitations using pagination' })
  @ApiOkResponse({ type: PaginatedDto })
  async findAllPaginated(@Paginate() query: PaginateQuery) {
    const rows = await this.invitationsService.findAllPaginated(query);
    return new PaginatedDto(this.mapper, rows, ProjectInvitationEntity, ProjectInvitationDto);
  }

  @Get('preview/:token')
  @AllowAnonymous()
  @ApiOperation({ summary: 'Preview an invitation before accepting it' })
  @ApiOkResponse({ type: ProjectInvitationDto })
  preview(@Param('token') token: string) {
    return this.invitationsService.previewInvitation(token);
  }

  @Post(':id/resend')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({ summary: 'Replace an invitation token and resend the email' })
  @ApiOkResponse({ type: ProjectInvitationDto })
  async resend(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<{ invitation: ProjectInvitationDto; acceptUrl: string; emailSent: boolean }> {
    const result = await this.invitationsService.resendInvitation(
      id,
      session.user.id,
      request.originalUrl,
    );
    return {
      acceptUrl: result.acceptUrl,
      emailSent: result.emailSent,
      invitation: this.mapper.map(result.invitation, ProjectInvitationEntity, ProjectInvitationDto),
    };
  }

  @Post(':id/revoke')
  @OrgRoles([OrganizationRole.SUPERADMIN])
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({ summary: 'Revoke a pending invitation' })
  @ApiOkResponse({ type: ProjectInvitationDto })
  async revoke(
    @Param('id') id: string,
    @Session() session: AppSession,
    @Req() request: Request,
  ): Promise<ProjectInvitationDto> {
    const entity = await this.invitationsService.revokeInvitation(
      id,
      session.user.id,
      request.originalUrl,
    );
    return this.mapper.map(entity, ProjectInvitationEntity, ProjectInvitationDto);
  }

  @Post('accept')
  @AllowAnonymous()
  @ApiOperation({
    summary:
      'Accept an invitation. New users set their password here; existing users confirm their password.',
  })
  @ApiOkResponse({ description: 'Invitation accepted successfully.' })
  @ApiResponse({ status: 404, description: 'Invitation not found.' })
  @ApiResponse({
    status: 400,
    description: 'Invitation is expired, cancelled, or already accepted.',
  })
  accept(@Body() dto: AcceptProjectInvitationDto) {
    return this.invitationsService.acceptInvitation(dto);
  }
}
