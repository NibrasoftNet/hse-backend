import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AllowAnonymous,
  OrgRoles,
  Session,
} from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import {
  ALL_ORGANIZATION_ACCESS_ROLES,
  ORGANIZATION_CREATOR_ROLE,
  OrganizationRole,
} from '../organization/organization.constants.js';
import type { createAuth } from '../create-auth.js';

type AppSession = UserSession<ReturnType<typeof createAuth>>;

/**
 * Small, self-contained examples used to verify authentication and
 * organization-role authorization from Swagger UI.
 *
 * Flow: register/sign in through the Better Auth endpoints, create an
 * organization (client or contractor), call `organization/set-active`, then
 * execute these routes with the returned session token.
 */
@ApiTags('RBAC examples')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'rbac', version: '1' })
export class RbacExampleController {
  @AllowAnonymous()
  @Get('public')
  @ApiOperation({ summary: 'Public route, no session required' })
  publicRoute() {
    return { message: 'Accessible without authentication.' };
  }

  @Get('me')
  @ApiOperation({ summary: 'Returns the current session (any signed-in user)' })
  @ApiResponse({ status: 401, description: 'No valid session.' })
  me(@Session() session: AppSession) {
    return {
      user: session.user,
      activeOrganizationId: session.session.activeOrganizationId,
    };
  }

  @OrgRoles([OrganizationRole.SUPERADMIN, ORGANIZATION_CREATOR_ROLE])
  @Get('superadmin')
  @ApiOperation({
    summary: 'Client organization SUPERADMIN (or organization owner) only',
  })
  @ApiResponse({
    status: 403,
    description: 'No active organization, or the member role is not allowed.',
  })
  superadmin() {
    return { message: 'SUPERADMIN access granted.' };
  }

  @OrgRoles([OrganizationRole.INITIATOR, ORGANIZATION_CREATOR_ROLE])
  @Get('issuer')
  @ApiOperation({
    summary: 'Client organization INITIATOR (or organization owner) only',
  })
  @ApiResponse({
    status: 403,
    description: 'No active organization, or the member role is not allowed.',
  })
  issuer() {
    return { message: 'INITIATOR access granted.' };
  }

  @OrgRoles([OrganizationRole.APPROVER, ORGANIZATION_CREATOR_ROLE])
  @Get('approver')
  @ApiOperation({
    summary: 'Client organization APPROVER (or organization owner) only',
  })
  @ApiResponse({
    status: 403,
    description: 'No active organization, or the member role is not allowed.',
  })
  approver() {
    return { message: 'APPROVER access granted.' };
  }

  @OrgRoles([OrganizationRole.CONTRACTOR, ORGANIZATION_CREATOR_ROLE])
  @Get('contractor')
  @ApiOperation({
    summary: 'Contractor organization CONTRACTOR (or organization owner) only',
  })
  @ApiResponse({
    status: 403,
    description: 'No active organization, or the member role is not allowed.',
  })
  contractor() {
    return { message: 'CONTRACTOR access granted.' };
  }

  @OrgRoles([...ALL_ORGANIZATION_ACCESS_ROLES])
  @Get('any-member')
  @ApiOperation({
    summary: 'Any organization member with an active organization',
  })
  @ApiResponse({
    status: 403,
    description: 'No active organization, or the member role is not allowed.',
  })
  anyMember() {
    return { message: 'Organization member access granted.' };
  }
}
