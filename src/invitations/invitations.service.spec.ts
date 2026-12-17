import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  OrganizationRole,
  OrganizationType,
} from '../auth/organization/organization.constants.js';
import { ProjectInvitationStatus } from './invitation.enum.js';
import { InvitationsService } from './invitations.service.js';

function createService() {
  const invitationsRepository = {
    create: vi.fn((input: object) => input),
    save: vi.fn(async (input: object) => input),
    findOne: vi.fn(),
    find: vi.fn(),
  };
  const projectMembersRepository = {
    create: vi.fn((input: object) => input),
    save: vi.fn(async (input: object) => input),
    findOne: vi.fn().mockResolvedValue(null),
  };
  const projectsRepository = { find: vi.fn() };
  const organizationsRepository = {
    findOne: vi.fn().mockResolvedValue(null),
  };
  const membersRepository = {
    create: vi.fn((input: object) => input),
    save: vi.fn(async (input: object) => input),
    findOne: vi.fn().mockResolvedValue(null),
  };
  const usersRepository = {
    findOne: vi.fn(),
    update: vi.fn(async () => ({})),
  };
  const adapter = {
    findOne: vi.fn(({ model }: { model: string }) => {
      if (model === 'project_invitation') {
        return invitationsRepository.findOne();
      }
      if (model === 'user') {
        return usersRepository.findOne();
      }
      if (model === 'member') {
        return membersRepository.findOne();
      }
      return projectMembersRepository.findOne();
    }),
    create: vi.fn(async ({ data }: { data: object }) => data),
    update: vi.fn(async () => ({})),
    updateMany: vi.fn(async ({ update }: { update: object }) => {
      const invitation = await invitationsRepository.findOne();
      Object.assign(invitation, update);
      return 1;
    }),
  };
  const authService = {
    api: {
      signUpEmail: vi.fn(async () => ({ user: { id: 'new-user-id' } })),
      signInEmail: vi.fn(async () => ({ user: { id: 'existing-user-id' } })),
    },
    instance: {
      $context: Promise.resolve({
        adapter: {
          ...adapter,
          transaction: vi.fn(
            (callback: (currentAdapter: typeof adapter) => Promise<unknown>) =>
              callback(adapter),
          ),
        },
      }),
    },
  };
  const mailService = {
    sendProjectInvitation: vi.fn(async () => undefined),
  };
  const configService = {
    get: vi.fn((key: string) => {
      const urls: Record<string, string> = {
        'app.frontendDomain': 'https://hse-superadmin.nibrasoft.com',
        'app.clientFrontendUrl': 'https://hse-client.nibrasoft.com',
        'app.contractorFrontendUrl': 'https://hse-contractor.nibrasoft.com',
      };
      return urls[key];
    }),
  };
  const auditService = { record: vi.fn().mockResolvedValue({}) };

  const service = new InvitationsService(
    invitationsRepository as never,
    projectMembersRepository as never,
    projectsRepository as never,
    organizationsRepository as never,
    membersRepository as never,
    usersRepository as never,
    authService as never,
    mailService as never,
    configService as never,
    auditService as never,
  );

  return {
    service,
    invitationsRepository,
    projectMembersRepository,
    projectsRepository,
    organizationsRepository,
    membersRepository,
    usersRepository,
    authService,
    mailService,
    adapter,
  };
}

const clientOrganization = {
  id: 'client-org',
  name: 'QAFCO',
  type: OrganizationType.CLIENT,
  active: true,
};

const contractorOrganization = {
  id: 'contractor-org',
  name: 'CCC',
  type: OrganizationType.CONTRACTOR,
  active: true,
};

describe('InvitationsService', () => {
  it.each([
    [
      clientOrganization,
      OrganizationRole.INITIATOR,
      'https://hse-client.nibrasoft.com',
    ],
    [
      contractorOrganization,
      OrganizationRole.CONTRACTOR,
      'https://hse-contractor.nibrasoft.com',
    ],
    [
      clientOrganization,
      OrganizationRole.SUPERADMIN,
      'https://hse-superadmin.nibrasoft.com',
    ],
  ])(
    'builds the acceptance link for the %s application',
    async (organization, role, frontendUrl) => {
      const {
        service,
        organizationsRepository,
        projectsRepository,
        mailService,
      } = createService();
      organizationsRepository.findOne.mockResolvedValue(organization);
      projectsRepository.find.mockResolvedValue([
        {
          id: 'project-1',
          clientId: organization.id,
          contractorId: organization.id,
        },
      ]);

      const result = await service.createInvitation(
        {
          email: 'user@example.com',
          organizationId: organization.id,
          role: role as never,
          projectIds: ['project-1'],
        },
        'inviter-id',
      );

      expect(
        result.acceptUrl.startsWith(`${frontendUrl}/accept-invitation?token=`),
      ).toBe(true);
      expect(mailService.sendProjectInvitation).toHaveBeenCalledWith(
        'user@example.com',
        expect.objectContaining({ acceptUrl: result.acceptUrl }),
      );
    },
  );

  it('uses the organization app when resending an invitation', async () => {
    const { service, invitationsRepository, projectsRepository, mailService } =
      createService();
    const invitation = {
      id: 'invitation-id',
      token: 'old-token',
      email: 'user@example.com',
      organizationId: contractorOrganization.id,
      organization: contractorOrganization,
      role: OrganizationRole.CONTRACTOR,
      projectIds: ['project-1'],
      status: ProjectInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
    };
    invitationsRepository.findOne.mockResolvedValue(invitation);
    projectsRepository.find.mockResolvedValue([{ name: 'Project One' }]);

    const result = await service.resendInvitation(
      'invitation-id',
      'inviter-id',
    );

    expect(
      result.acceptUrl.startsWith(
        'https://hse-contractor.nibrasoft.com/accept-invitation?token=',
      ),
    ).toBe(true);
    expect(mailService.sendProjectInvitation).toHaveBeenCalledWith(
      'user@example.com',
      expect.objectContaining({ acceptUrl: result.acceptUrl }),
    );
  });

  it('rejects a role that does not belong to the organization type', async () => {
    const { service, organizationsRepository } = createService();
    organizationsRepository.findOne.mockResolvedValue(clientOrganization);

    await expect(
      service.createInvitation(
        {
          email: 'user@example.com',
          organizationId: clientOrganization.id,
          role: 'CONTRACTOR' as never,
          projectIds: ['project-1'],
        },
        'inviter-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects projects that do not belong to the organization', async () => {
    const { service, organizationsRepository, projectsRepository } =
      createService();
    organizationsRepository.findOne.mockResolvedValue(contractorOrganization);
    projectsRepository.find.mockResolvedValue([
      {
        id: 'project-1',
        clientId: 'another-org',
        contractorId: 'another-org',
      },
    ]);

    await expect(
      service.createInvitation(
        {
          email: 'user@example.com',
          organizationId: contractorOrganization.id,
          role: 'CONTRACTOR' as never,
          projectIds: ['project-1'],
        },
        'inviter-id',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates an account and assigns all invitation projects on acceptance', async () => {
    const {
      service,
      invitationsRepository,
      organizationsRepository,
      usersRepository,
      authService,
      adapter,
    } = createService();

    const invitation = {
      token: 'token',
      email: 'new@example.com',
      organizationId: contractorOrganization.id,
      role: 'CONTRACTOR',
      projectIds: ['project-1', 'project-2'],
      status: ProjectInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
    };
    invitationsRepository.findOne.mockResolvedValue(invitation);
    organizationsRepository.findOne.mockResolvedValue(contractorOrganization);
    usersRepository.findOne.mockResolvedValue(null);

    const result = await service.acceptInvitation({
      token: 'token',
      password: 'Password123!',
      name: 'New User',
    });

    expect(authService.api.signUpEmail).toHaveBeenCalled();
    expect(adapter.update).toHaveBeenCalledWith({
      model: 'user',
      where: [{ field: 'id', value: 'new-user-id' }],
      update: { emailVerified: true },
    });
    expect(adapter.create).toHaveBeenCalledWith({
      model: 'member',
      forceAllowId: true,
      data: expect.objectContaining({
        role: 'CONTRACTOR',
        userId: 'new-user-id',
      }),
    });
    expect(adapter.create).toHaveBeenCalledTimes(3);
    expect(result.projectIds).toEqual(['project-1', 'project-2']);
    expect(result.accountCreated).toBe(true);
    expect(invitation.status).toBe(ProjectInvitationStatus.ACCEPTED);
  });

  it('adds projects for an existing member without changing their role', async () => {
    const {
      service,
      invitationsRepository,
      organizationsRepository,
      usersRepository,
      membersRepository,
      authService,
      adapter,
    } = createService();

    const invitation = {
      token: 'token',
      email: 'existing@example.com',
      organizationId: contractorOrganization.id,
      role: 'CONTRACTOR',
      projectIds: ['project-3'],
      status: ProjectInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
    };
    invitationsRepository.findOne.mockResolvedValue(invitation);
    organizationsRepository.findOne.mockResolvedValue(contractorOrganization);
    usersRepository.findOne.mockResolvedValue({
      id: 'existing-user-id',
      email: 'existing@example.com',
    });
    membersRepository.findOne.mockResolvedValue({ role: 'CONTRACTOR' });

    const result = await service.acceptInvitation({
      token: 'token',
      password: 'Password123!',
    });

    expect(authService.api.signInEmail).toHaveBeenCalled();
    expect(authService.api.signUpEmail).not.toHaveBeenCalled();
    expect(adapter.create).toHaveBeenCalledTimes(1);
    expect(adapter.create).toHaveBeenCalledWith({
      model: 'project_member',
      forceAllowId: true,
      data: expect.objectContaining({
        projectId: 'project-3',
        userId: 'existing-user-id',
      }),
    });
    expect(result.accountCreated).toBe(false);
  });

  it('rejects an expired invitation', async () => {
    const { service, invitationsRepository } = createService();
    invitationsRepository.findOne.mockResolvedValue({
      status: ProjectInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      service.acceptInvitation({ token: 'token', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
