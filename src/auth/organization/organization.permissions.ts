import { createAccessControl } from 'better-auth/plugins/access';
import {
  defaultRoles,
  defaultStatements,
} from 'better-auth/plugins/organization/access';
import { OrganizationRole } from './organization.constants.js';

/**
 * Access-control statements used by Better Auth's organization plugin.
 *
 * The statements are the single source of truth for authorization. The API
 * enforces them with the organization plugin (`@OrgRoles`, `hasPermission`),
 * and the frontends evaluate the very same statements through the
 * organization client plugin (`checkRolePermission`) instead of comparing
 * role names. Keep this file in sync with
 * `hse-frontend/packages/hse/src/auth/permissions.ts`.
 *
 * Resources:
 * - `workspace`: the persona entry points of section 7 of the specification.
 * - `user`, `category`, `project`: the Super Admin functions of section 3.4.
 * - `finding`: the operational capabilities of the RBAC table in section 8.
 *
 * The default statements and roles are kept so Better Auth's built-in roles
 * (`owner`, `admin`, `member`) retain their organization management
 * permissions. Domain permissions are deliberately *not* granted to `owner`:
 * a member holds `owner` next to a domain role (for example
 * `owner,CONTRACTOR`), and the plugin authorizes a request when any of the
 * member's roles allows it, so a permissive `owner` would defeat the domain
 * role boundaries.
 */
export const organizationStatements = {
  ...defaultStatements,
  organization: ['create', 'read', 'update', 'delete'],
  workspace: ['admin', 'client', 'contractor'],
  user: ['create', 'read', 'update', 'deactivate'],
  category: ['create', 'read', 'update', 'deactivate'],
  project: ['create', 'read', 'update', 'delete'],
  finding: [
    'create',
    'read',
    'update',
    'submit',
    'approve',
    'verify',
    'respond',
    'request-extension',
    'review-extension',
  ],
} as const;

export const organizationAccessControl = createAccessControl(
  organizationStatements,
);

/**
 * Roles registered with the organization plugin.
 *
 * The Super Admin manages users, finding categories, projects and
 * invitations, and receives no operational finding permission: the
 * specification excludes finding management and business approval from that
 * role. The Initiator (the "issuer" persona) raises and verifies findings and
 * decides extensions on findings they raised; the Approver decides on findings, and the
 * Contractor answers the findings assigned to its account.
 */
export const organizationRoles = {
  ...defaultRoles,
  [OrganizationRole.SUPERADMIN]: organizationAccessControl.newRole({
    organization: ['create', 'read', 'update', 'delete'],
    member: ['create', 'update', 'delete'],
    invitation: ['create', 'cancel'],
    team: ['create', 'update', 'delete'],
    ac: ['create', 'read', 'update', 'delete'],
    workspace: ['admin'],
    user: ['create', 'read', 'update', 'deactivate'],
    category: ['create', 'read', 'update', 'deactivate'],
    project: ['create', 'read', 'update', 'delete'],
  }),
  [OrganizationRole.INITIATOR]: organizationAccessControl.newRole({
    workspace: ['client'],
    finding: ['create', 'read', 'update', 'submit', 'verify', 'review-extension'],
  }),
  [OrganizationRole.APPROVER]: organizationAccessControl.newRole({
    workspace: ['client'],
    finding: ['create', 'read', 'update', 'submit', 'approve', 'review-extension'],
  }),
  [OrganizationRole.CONTRACTOR]: organizationAccessControl.newRole({
    workspace: ['contractor'],
    finding: ['read', 'respond', 'request-extension'],
  }),
};
