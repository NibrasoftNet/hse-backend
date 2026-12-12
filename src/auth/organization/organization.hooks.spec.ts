import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { createOrganizationHooks } from './organization.hooks.js';
import {
  OrganizationRole,
  OrganizationType,
} from './organization.constants.js';

function createDataSourceMock(memberCount: number): DataSource {
  const queryBuilder = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getRawOne: vi.fn().mockResolvedValue({ count: String(memberCount) }),
  };

  const queryRunner = {
    connect: vi.fn().mockResolvedValue(undefined),
    release: vi.fn().mockResolvedValue(undefined),
    hasTable: vi.fn().mockResolvedValue(true),
    manager: {
      createQueryBuilder: vi.fn(() => queryBuilder),
    },
  };

  return {
    entityMetadatas: [
      {
        tableName: 'member',
        tablePath: 'member',
        target: class Member {},
      },
    ],
    createQueryRunner: vi.fn(() => queryRunner),
  } as unknown as DataSource;
}

function organization(type: OrganizationType, id = 'org-1') {
  return { id, type };
}

describe('createOrganizationHooks', () => {
  it('validates the type when creating an organization', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(0));

    await expect(
      hooks.beforeCreateOrganization?.({
        organization: { name: 'Client', slug: 'client', type: 'client' },
      } as never),
    ).resolves.toEqual({ data: { type: OrganizationType.CLIENT } });

    await expect(
      hooks.beforeCreateOrganization?.({
        organization: { name: 'Bad', slug: 'bad', type: 'supplier' },
      } as never),
    ).rejects.toThrow('Organization type must be one of');
  });

  it('rejects changing the organization type', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(0));

    await expect(
      hooks.beforeUpdateOrganization?.({
        organization: { type: OrganizationType.CONTRACTOR },
      } as never),
    ).rejects.toThrow('Organization type cannot be changed');

    await expect(
      hooks.beforeUpdateOrganization?.({
        organization: { name: 'Renamed' },
      } as never),
    ).resolves.toBeUndefined();
  });

  it('gives the creator the owner role plus the type default role', async () => {
    const clientHooks = createOrganizationHooks(createDataSourceMock(0));
    await expect(
      clientHooks.beforeAddMember?.({
        member: { role: 'owner' },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).resolves.toEqual({
      data: { role: 'owner,INITIATOR' },
    });

    const contractorHooks = createOrganizationHooks(createDataSourceMock(0));
    await expect(
      contractorHooks.beforeAddMember?.({
        member: { role: 'owner' },
        organization: organization(OrganizationType.CONTRACTOR),
      } as never),
    ).resolves.toEqual({
      data: { role: 'owner,CONTRACTOR' },
    });
  });

  it('reserves the owner role for the first member', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(1));

    await expect(
      hooks.beforeAddMember?.({
        member: { role: 'owner' },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).rejects.toThrow('reserved for the organization creator');
  });

  it('enforces the role matrix for members', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(1));

    await expect(
      hooks.beforeAddMember?.({
        member: { role: OrganizationRole.APPROVER },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).resolves.toBeUndefined();

    await expect(
      hooks.beforeAddMember?.({
        member: { role: OrganizationRole.CONTRACTOR },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).rejects.toThrow('not valid for client organizations');
  });

  it('enforces the role matrix for invitations', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(1));

    await expect(
      hooks.beforeCreateInvitation?.({
        invitation: { role: OrganizationRole.APPROVER },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).resolves.toBeUndefined();

    await expect(
      hooks.beforeCreateInvitation?.({
        invitation: { role: 'owner' },
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).rejects.toThrow('cannot be assigned through an invitation');

    await expect(
      hooks.beforeCreateInvitation?.({
        invitation: { role: OrganizationRole.INITIATOR },
        organization: organization(OrganizationType.CONTRACTOR),
      } as never),
    ).rejects.toThrow('not valid for contractor organizations');
  });

  it('prevents promoting a member to owner', async () => {
    const hooks = createOrganizationHooks(createDataSourceMock(1));

    await expect(
      hooks.beforeUpdateMemberRole?.({
        member: { role: OrganizationRole.APPROVER },
        newRole: 'owner',
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).rejects.toThrow('reserved for the organization creator');

    await expect(
      hooks.beforeUpdateMemberRole?.({
        member: { role: 'owner,INITIATOR' },
        newRole: 'owner,APPROVER',
        organization: organization(OrganizationType.CLIENT),
      } as never),
    ).resolves.toBeUndefined();
  });
});
