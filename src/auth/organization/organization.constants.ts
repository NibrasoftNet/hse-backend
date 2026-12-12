import { APIError } from 'better-auth/api';

/**
 * The two kinds of organization this application supports.
 */
export enum OrganizationType {
  CLIENT = 'client',
  CONTRACTOR = 'contractor',
}

/**
 * Domain roles that can be assigned to organization members.
 *
 * These are deliberately separate from Better Auth's built-in `owner` role,
 * which is reserved for the user who creates the organization and is
 * responsible for managing its members.
 */
export enum OrganizationRole {
  SUPERADMIN = 'SUPERADMIN',
  INITIATOR = 'INITIATOR',
  APPROVER = 'APPROVER',
  CONTRACTOR = 'CONTRACTOR',
}

/**
 * Better Auth's built-in organization creator role.
 */
export const ORGANIZATION_CREATOR_ROLE = 'owner';
export const QAFCO_ORGANIZATION_SLUG = 'qafco';

/**
 * The only roles that may be assigned to members of each organization type.
 */
export const ORGANIZATION_ROLES_BY_TYPE: Readonly<
  Record<OrganizationType, readonly OrganizationRole[]>
> = {
  [OrganizationType.CLIENT]: [
    OrganizationRole.SUPERADMIN,
    OrganizationRole.INITIATOR,
    OrganizationRole.APPROVER,
  ],
  [OrganizationType.CONTRACTOR]: [OrganizationRole.CONTRACTOR],
};

/**
 * Every domain role, across both organization types.
 */
export const ALL_ORGANIZATION_ROLES: readonly OrganizationRole[] = [
  OrganizationRole.SUPERADMIN,
  OrganizationRole.INITIATOR,
  OrganizationRole.APPROVER,
  OrganizationRole.CONTRACTOR,
];

/**
 * Roles that grant access to organization-scoped resources. The creator role
 * is included so an organization owner can always reach the resources they
 * manage, even if their domain role is changed later.
 */
export const ALL_ORGANIZATION_ACCESS_ROLES: readonly string[] = [
  ...ALL_ORGANIZATION_ROLES,
  ORGANIZATION_CREATOR_ROLE,
];

/**
 * Better Auth stores multiple roles as a comma-separated string.
 */
export function parseRoleList(role: string | null | undefined): string[] {
  if (!role) return [];

  return role
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

export function isOrganizationType(value: unknown): value is OrganizationType {
  return (
    value === OrganizationType.CLIENT || value === OrganizationType.CONTRACTOR
  );
}

export function assertOrganizationType(value: unknown): OrganizationType {
  if (isOrganizationType(value)) return value;

  throw new APIError('BAD_REQUEST', {
    message: `Organization type must be one of: ${Object.values(
      OrganizationType,
    ).join(', ')}.`,
  });
}

export function defaultRoleForOrganizationType(
  type: OrganizationType,
): OrganizationRole {
  return type === OrganizationType.CLIENT
    ? OrganizationRole.INITIATOR
    : OrganizationRole.CONTRACTOR;
}

export function getAllowedOrganizationRoles(
  type: OrganizationType,
): readonly OrganizationRole[] {
  return ORGANIZATION_ROLES_BY_TYPE[type];
}

export function assertRolesAllowedForOrganization(
  type: OrganizationType,
  roles: readonly string[],
): void {
  const allowedRoles = getAllowedOrganizationRoles(type);
  const invalidRoles = roles.filter(
    (role) => !allowedRoles.some((allowedRole) => allowedRole === role),
  );

  if (invalidRoles.length === 0) return;

  throw new APIError('BAD_REQUEST', {
    message: `Role(s) ${invalidRoles.join(
      ', ',
    )} are not valid for ${type} organizations. Allowed roles: ${allowedRoles.join(
      ', ',
    )}.`,
  });
}

export function assertOrganizationRoleAssignments(
  organization: { type?: unknown; slug: string },
  roles: readonly string[],
): void {
  const type = assertOrganizationType(organization.type);
  assertRolesAllowedForOrganization(type, roles);

  if (
    roles.includes(OrganizationRole.SUPERADMIN) &&
    organization.slug !== QAFCO_ORGANIZATION_SLUG
  ) {
    throw new APIError('FORBIDDEN', {
      message:
        'The SUPERADMIN role is available only in the QAFCO organization.',
    });
  }
}
