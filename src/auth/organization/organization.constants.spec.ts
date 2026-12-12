import { describe, expect, it } from 'vitest';
import {
  ALL_ORGANIZATION_ACCESS_ROLES,
  ORGANIZATION_CREATOR_ROLE,
  OrganizationRole,
  OrganizationType,
  assertOrganizationType,
  assertOrganizationRoleAssignments,
  assertRolesAllowedForOrganization,
  defaultRoleForOrganizationType,
  isOrganizationType,
  parseRoleList,
} from './organization.constants.js';

describe('organization constants', () => {
  it('parses comma-separated role lists', () => {
    expect(parseRoleList('owner,INITIATOR')).toEqual(['owner', 'INITIATOR']);
    expect(parseRoleList(' INITIATOR , APPROVER ')).toEqual([
      'INITIATOR',
      'APPROVER',
    ]);
    expect(parseRoleList(', ,')).toEqual([]);
    expect(parseRoleList(undefined)).toEqual([]);
  });

  it('recognizes the supported organization types', () => {
    expect(isOrganizationType(OrganizationType.CLIENT)).toBe(true);
    expect(isOrganizationType(OrganizationType.CONTRACTOR)).toBe(true);
    expect(isOrganizationType('supplier')).toBe(false);
    expect(assertOrganizationType(OrganizationType.CLIENT)).toBe(
      OrganizationType.CLIENT,
    );
    expect(() => assertOrganizationType('supplier')).toThrow(
      'Organization type must be one of',
    );
  });

  it('maps each organization type to its default role', () => {
    expect(defaultRoleForOrganizationType(OrganizationType.CLIENT)).toBe(
      OrganizationRole.INITIATOR,
    );
    expect(defaultRoleForOrganizationType(OrganizationType.CONTRACTOR)).toBe(
      OrganizationRole.CONTRACTOR,
    );
  });

  it('allows only roles that belong to the organization type', () => {
    expect(() =>
      assertRolesAllowedForOrganization(OrganizationType.CLIENT, [
        OrganizationRole.SUPERADMIN,
        OrganizationRole.INITIATOR,
        OrganizationRole.APPROVER,
      ]),
    ).not.toThrow();

    expect(() =>
      assertRolesAllowedForOrganization(OrganizationType.CLIENT, [
        OrganizationRole.CONTRACTOR,
      ]),
    ).toThrow('not valid for client organizations');

    expect(() =>
      assertRolesAllowedForOrganization(OrganizationType.CONTRACTOR, [
        OrganizationRole.SUPERADMIN,
      ]),
    ).toThrow('not valid for contractor organizations');

    expect(() =>
      assertRolesAllowedForOrganization(OrganizationType.CONTRACTOR, [
        OrganizationRole.CONTRACTOR,
      ]),
    ).not.toThrow();

    expect(() =>
      assertRolesAllowedForOrganization(OrganizationType.CONTRACTOR, [
        OrganizationRole.INITIATOR,
      ]),
    ).toThrow('not valid for contractor organizations');
  });

  it('allows the SUPERADMIN role only in QAFCO', () => {
    expect(() =>
      assertOrganizationRoleAssignments(
        { type: OrganizationType.CLIENT, slug: 'qafco' },
        [OrganizationRole.SUPERADMIN],
      ),
    ).not.toThrow();

    expect(() =>
      assertOrganizationRoleAssignments(
        { type: OrganizationType.CLIENT, slug: 'another-client' },
        [OrganizationRole.SUPERADMIN],
      ),
    ).toThrow('available only in the QAFCO organization');
  });

  it('keeps the creator role in the access-role list', () => {
    expect(ALL_ORGANIZATION_ACCESS_ROLES).toContain(ORGANIZATION_CREATOR_ROLE);
  });
});
