import { APIError } from 'better-auth/api';
import type { OrganizationOptions } from 'better-auth/plugins';
import type { DataSource } from 'typeorm';
import {
  ORGANIZATION_CREATOR_ROLE,
  assertOrganizationType,
  assertOrganizationRoleAssignments,
  defaultRoleForOrganizationType,
  parseRoleList,
} from './organization.constants.js';

type OrganizationHooks = NonNullable<OrganizationOptions['organizationHooks']>;

/**
 * Enforces the organization-type/role matrix at the Better Auth API boundary.
 *
 * Better Auth's organization plugin knows about roles but not about
 * organization types, so these hooks reject any member or invitation whose
 * role does not belong to the organization's type. They also keep the
 * built-in `owner` role exclusive to the user who creates the organization.
 */
export function createOrganizationHooks(
  dataSource: DataSource,
): OrganizationHooks {
  async function countMembers(organizationId: string): Promise<number> {
    const metadata = dataSource.entityMetadatas.find(
      (entity) => entity.tableName === 'member',
    );
    if (!metadata) return 0;

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      // The member table may not exist yet on the very first organization
      // creation, before the adapter has written the creator's membership.
      if (!(await queryRunner.hasTable(metadata.tablePath))) return 0;

      const result = await queryRunner.manager
        .createQueryBuilder()
        .select('COUNT(*)', 'count')
        .from(metadata.target, 'member')
        .where('member.organizationId = :organizationId', { organizationId })
        .getRawOne<{ count: string }>();

      return Number(result?.count ?? 0);
    } finally {
      await queryRunner.release();
    }
  }

  return {
    beforeCreateOrganization: async ({ organization }) => {
      const type = assertOrganizationType(organization.type);
      return { data: { type } };
    },

    beforeUpdateOrganization: async ({ organization }) => {
      if (organization.type !== undefined) {
        throw new APIError('BAD_REQUEST', {
          message: 'Organization type cannot be changed.',
        });
      }
    },

    beforeAddMember: async ({ member, organization }) => {
      if ((organization as { active?: boolean }).active === false) {
        throw new APIError('FORBIDDEN', {
          message: 'This organization is deactivated.',
        });
      }
      const type = assertOrganizationType(organization.type);
      const roles = parseRoleList(member.role);

      if (!roles.includes(ORGANIZATION_CREATOR_ROLE)) {
        assertOrganizationRoleAssignments(organization, roles);
        return;
      }

      const memberCount = await countMembers(organization.id);
      if (memberCount > 0) {
        throw new APIError('BAD_REQUEST', {
          message: `The ${ORGANIZATION_CREATOR_ROLE} role is reserved for the organization creator.`,
        });
      }

      // The creator keeps Better Auth's owner role for organization
      // management and also receives the default domain role for the
      // organization type, so they can use organization-scoped endpoints.
      const defaultRole = defaultRoleForOrganizationType(type);
      const bootstrapRoles = Array.from(new Set([...roles, defaultRole]));

      return { data: { role: bootstrapRoles.join(',') } };
    },

    beforeCreateInvitation: async ({ invitation, organization }) => {
      if ((organization as { active?: boolean }).active === false) {
        throw new APIError('FORBIDDEN', {
          message: 'This organization is deactivated.',
        });
      }
      const roles = parseRoleList(invitation.role);

      if (roles.includes(ORGANIZATION_CREATOR_ROLE)) {
        throw new APIError('BAD_REQUEST', {
          message: `The ${ORGANIZATION_CREATOR_ROLE} role cannot be assigned through an invitation.`,
        });
      }

      assertOrganizationRoleAssignments(organization, roles);
    },

    beforeAcceptInvitation: async ({ invitation, organization }) => {
      if ((organization as { active?: boolean }).active === false) {
        throw new APIError('FORBIDDEN', {
          message: 'This organization is deactivated.',
        });
      }
      assertOrganizationRoleAssignments(
        organization,
        parseRoleList(invitation.role),
      );
    },

    beforeUpdateMemberRole: async ({ member, newRole, organization }) => {
      const currentRoles = parseRoleList(member.role);
      const nextRoles = parseRoleList(newRole);

      if (
        nextRoles.includes(ORGANIZATION_CREATOR_ROLE) &&
        !currentRoles.includes(ORGANIZATION_CREATOR_ROLE)
      ) {
        throw new APIError('BAD_REQUEST', {
          message: `The ${ORGANIZATION_CREATOR_ROLE} role is reserved for the organization creator.`,
        });
      }

      assertOrganizationRoleAssignments(
        organization,
        nextRoles.filter((role) => role !== ORGANIZATION_CREATOR_ROLE),
      );
    },
  };
}
