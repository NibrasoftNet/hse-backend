import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createAuth } from '../src/auth/create-auth.js';
import { Organization } from '../src/auth/entities/organization.entity.js';
import { User } from '../src/auth/entities/user.entity.js';
import {
  OrganizationRole,
  OrganizationType,
} from '../src/auth/organization/organization.constants.js';
import { DatabaseEntities } from '../src/database/entities.js';
import { DatabaseMigrations } from '../src/database/migrations/index.js';
import { SnakeCaseNamingStrategy } from '../src/database/naming-strategies/snake-case-naming.strategy.js';
import { InvitationsService } from '../src/invitations/invitations.service.js';
import { ProjectInvitationStatus } from '../src/invitations/invitation.enum.js';
import { ProjectEntity } from '../src/projects/entities/project.entity.js';

process.loadEnvFile();

const database = new DataSource({
  type: process.env.DATABASE_TYPE ?? 'postgres',
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT ?? 5436),
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: 'hse_invitations_test',
  synchronize: false,
  namingStrategy: new SnakeCaseNamingStrategy(),
  entities: [...DatabaseEntities],
  migrations: [...DatabaseMigrations],
  logging: false,
});

describe('Invitation lifecycle (PostgreSQL)', () => {
  let service: InvitationsService;
  let organization: Organization;
  let project: ProjectEntity;
  let inviterId: string;

  beforeAll(async () => {
    await database.initialize();
    await database.runMigrations();

    organization = await database.getRepository(Organization).save(
      database.getRepository(Organization).create({
        id: randomUUID(),
        name: 'Integration Contractor',
        slug: `contractor-${randomUUID()}`,
        type: OrganizationType.CONTRACTOR,
        createdAt: new Date(),
      }),
    );
    const client = await database.getRepository(Organization).save(
      database.getRepository(Organization).create({
        id: randomUUID(),
        name: 'Integration Client',
        slug: `client-${randomUUID()}`,
        type: OrganizationType.CLIENT,
        createdAt: new Date(),
      }),
    );
    const inviter = await database.getRepository(User).save(
      database.getRepository(User).create({
        id: randomUUID(),
        name: 'Invitation Admin',
        email: `admin-${randomUUID()}@example.com`,
        emailVerified: true,
      }),
    );
    project = await database.getRepository(ProjectEntity).save(
      database.getRepository(ProjectEntity).create({
        name: 'Integration Project',
        clientId: client.id,
        contractorId: organization.id,
      }),
    );

    const auth = createAuth(database, {
      appName: 'HSE Test',
      baseUrl: 'http://localhost:5020',
      secret: 'invitation-test-secret-at-least-32-characters',
      trustedOrigins: ['http://localhost:4002'],
      enableSchemaSync: false,
    });
    inviterId = inviter.id;
    service = new InvitationsService(
      database.getRepository('project_invitation'),
      database.getRepository('project_member'),
      database.getRepository(ProjectEntity),
      database.getRepository(Organization),
      database.getRepository('member'),
      database.getRepository(User),
      { api: auth.api, instance: auth } as never,
      { sendProjectInvitation: vi.fn().mockResolvedValue(undefined) } as never,
      { get: vi.fn(() => 'http://localhost:4002') } as never,
      { record: vi.fn().mockResolvedValue({}) } as never,
    );
  });

  afterAll(async () => {
    if (database.isInitialized) {
      await database.destroy();
    }
  });

  it('allows only one concurrent acceptance', async () => {
    const email = `new-${randomUUID()}@example.com`;
    const { invitation } = await service.createInvitation(
      {
        email,
        organizationId: organization.id,
        role: OrganizationRole.CONTRACTOR,
        projectIds: [project.id],
      },
      inviterId,
    );
    const dto = {
      token: invitation.token,
      password: 'Password123!',
      name: 'New User',
    };

    const results = await Promise.allSettled([
      service.acceptInvitation(dto),
      service.acceptInvitation(dto),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(await database.getRepository(User).count({ where: { email } })).toBe(
      1,
    );
    expect(
      await database.getRepository('member').count({
        where: { organizationId: organization.id },
      }),
    ).toBe(1);
  });

  it('rolls back account and membership writes when a project assignment fails', async () => {
    const email = `rollback-${randomUUID()}@example.com`;
    const invitation = await database.getRepository('project_invitation').save(
      database.getRepository('project_invitation').create({
        token: randomUUID(),
        email,
        organizationId: organization.id,
        role: OrganizationRole.CONTRACTOR,
        projectIds: [project.id, randomUUID()],
        status: ProjectInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 60_000),
        invitedById: inviterId,
      }),
    );

    await expect(
      service.acceptInvitation({
        token: invitation.token,
        password: 'Password123!',
        name: 'Rollback User',
      }),
    ).rejects.toThrow();

    expect(await database.getRepository(User).count({ where: { email } })).toBe(
      0,
    );
    const unchanged = await service.previewInvitation(invitation.token);
    expect(unchanged.status).toBe(ProjectInvitationStatus.PENDING);
  });

  it('invalidates a resent token and rejects a revoked invitation', async () => {
    const { invitation } = await service.createInvitation(
      {
        email: `resend-${randomUUID()}@example.com`,
        organizationId: organization.id,
        role: OrganizationRole.CONTRACTOR,
        projectIds: [project.id],
      },
      inviterId,
    );
    const oldToken = invitation.token;

    const resent = await service.resendInvitation(invitation.id, inviterId);
    expect(resent.invitation.token).not.toBe(oldToken);
    await expect(
      service.acceptInvitation({ token: oldToken, password: 'Password123!' }),
    ).rejects.toThrow('Invitation not found');

    const revoked = await service.revokeInvitation(invitation.id, inviterId);
    expect(revoked.status).toBe(ProjectInvitationStatus.REVOKED);
    await expect(
      service.acceptInvitation({
        token: resent.invitation.token,
        password: 'Password123!',
      }),
    ).rejects.toThrow('already revoked');
  });

  it('rejects an expired invitation without creating an account', async () => {
    const { invitation } = await service.createInvitation(
      {
        email: `expired-${randomUUID()}@example.com`,
        organizationId: organization.id,
        role: OrganizationRole.CONTRACTOR,
        projectIds: [project.id],
      },
      inviterId,
    );
    invitation.expiresAt = new Date(Date.now() - 1_000);
    await database.getRepository('project_invitation').save(invitation);

    await expect(
      service.acceptInvitation({
        token: invitation.token,
        password: 'Password123!',
      }),
    ).rejects.toThrow('Invitation has expired');
  });
});
