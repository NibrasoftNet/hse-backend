import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OrganizationRole,
  OrganizationType,
} from '../auth/organization/organization.constants.js';
import { AdminUsersService } from './admin-users.service.js';

function createService() {
  const usersRepository = {
    findOne: vi.fn(),
    save: vi.fn(async (user) => user),
  };
  const organizationsRepository = { findOne: vi.fn() };
  const membersRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(async (member) => member),
  };
  const sessionsRepository = {
    delete: vi.fn().mockResolvedValue({ affected: 2 }),
  };
  const adapter = {
    update: vi.fn(async () => ({})),
    create: vi.fn(async ({ data }) => data),
  };
  const authService = {
    api: {
      signUpEmail: vi.fn().mockResolvedValue({ user: { id: 'new-user-id' } }),
    },
    instance: {
      $context: Promise.resolve({
        adapter: {
          ...adapter,
          transaction: vi.fn((callback: () => Promise<unknown>) => callback()),
        },
      }),
    },
  };
  const auditService = { record: vi.fn().mockResolvedValue({}) };
  const events = { emit: vi.fn() };
  const service = new AdminUsersService(
    usersRepository as never,
    organizationsRepository as never,
    membersRepository as never,
    sessionsRepository as never,
    authService as never,
    auditService as never,
    events as never,
  );
  return {
    service,
    usersRepository,
    organizationsRepository,
    membersRepository,
    sessionsRepository,
    auditService,
    events,
    authService,
    adapter,
  };
}

const qafco = {
  id: 'qafco-id',
  slug: 'qafco',
  type: OrganizationType.CLIENT,
};

describe('AdminUsersService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a user with role and pool attributes and records an audit event', async () => {
    const {
      service,
      usersRepository,
      organizationsRepository,
      membersRepository,
      auditService,
      authService,
      adapter,
    } = createService();
    organizationsRepository.findOne.mockResolvedValue(qafco);
    usersRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'new-user-id' });
    membersRepository.find.mockResolvedValue([]);

    await service.create(
      {
        name: 'New Initiator',
        email: 'initiator@example.com',
        password: 'Password123!',
        organizationId: qafco.id,
        role: OrganizationRole.INITIATOR,
        departmentFunction: 'HSE',
        poolIncluded: true,
      },
      'admin-id',
      '/api/v1/admin/users',
    );

    expect(authService.api.signUpEmail).toHaveBeenCalledWith({
      body: expect.objectContaining({
        email: 'initiator@example.com',
        departmentFunction: 'HSE',
        poolIncluded: true,
      }),
    });
    expect(adapter.create).toHaveBeenCalledWith({
      model: 'member',
      forceAllowId: true,
      data: expect.objectContaining({
        organizationId: qafco.id,
        userId: 'new-user-id',
        role: OrganizationRole.INITIATOR,
      }),
    });
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.user.created',
        resourceId: 'new-user-id',
      }),
    );
  });

  it('rejects a SUPERADMIN assignment outside QAFCO', async () => {
    const { service, organizationsRepository } = createService();
    organizationsRepository.findOne.mockResolvedValue({
      ...qafco,
      slug: 'other-client',
    });

    await expect(
      service.create(
        {
          name: 'Invalid Admin',
          email: 'invalid@example.com',
          password: 'Password123!',
          organizationId: 'other-client-id',
          role: OrganizationRole.SUPERADMIN,
        },
        'admin-id',
      ),
    ).rejects.toThrow('available only in the QAFCO organization');
  });

  it('updates role and pool attributes with previous/new audit values', async () => {
    const { service, usersRepository, membersRepository, auditService } =
      createService();
    usersRepository.findOne.mockResolvedValue({
      id: 'user-id',
      name: 'Old Name',
      active: true,
    });
    membersRepository.find.mockResolvedValue([
      {
        role: OrganizationRole.INITIATOR,
        organization: qafco,
      },
    ]);

    await service.update(
      'user-id',
      {
        organizationId: qafco.id,
        role: OrganizationRole.APPROVER,
        departmentFunction: 'Operations',
      },
      'admin-id',
    );

    expect(membersRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ role: OrganizationRole.APPROVER }),
    );
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.user.updated',
        payload: expect.objectContaining({
          previousRole: OrganizationRole.INITIATOR,
          newRole: OrganizationRole.APPROVER,
        }),
      }),
    );
  });

  it('deactivates a user, revokes sessions, and emits claimant-disabled data', async () => {
    const {
      service,
      usersRepository,
      membersRepository,
      sessionsRepository,
      auditService,
      events,
    } = createService();
    usersRepository.findOne.mockResolvedValue({ id: 'user-id', active: true });
    membersRepository.find.mockResolvedValue([
      { organizationId: 'qafco-id' },
      { organizationId: 'contractor-id' },
    ]);

    await service.setActive('user-id', false, 'admin-id');

    expect(sessionsRepository.delete).toHaveBeenCalledWith({
      userId: 'user-id',
    });
    expect(events.emit).toHaveBeenCalledWith(
      'user.disabled',
      expect.objectContaining({
        userId: 'user-id',
        organizationIds: ['qafco-id', 'contractor-id'],
      }),
    );
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'admin.user.deactivated',
        payload: expect.objectContaining({
          previousActive: true,
          newActive: false,
          revokedSessions: 2,
        }),
      }),
    );
  });
});
