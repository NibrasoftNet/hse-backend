import type { ConfigService } from '@nestjs/config';
import type { AuthService } from '@thallesp/nestjs-better-auth';
import type { DataSource } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AllConfigType } from '../../config/config.type.js';
import type { createAuth } from '../../auth/create-auth.js';
import { Member } from '../../auth/entities/member.entity.js';
import { Organization } from '../../auth/entities/organization.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import {
  OrganizationRole,
  OrganizationType,
} from '../../auth/organization/organization.constants.js';
import { ProjectEntity } from '../../projects/entities/project.entity.js';
import {
  FindingCategoryEntity,
  FindingCategoryType,
} from '../../findings-categories/entities/finding-category.entity.js';
import { ProductionBootstrapSeedService } from './production-bootstrap-seed.service.js';
import { PROJECT } from './master-data/master-data.values.js';
import {
  ENVIRONMENTAL_CATEGORIES,
  HAZARD_CATEGORIES,
} from './finding-category-seed-data.js';

const configValues: Record<string, string> = {
  'seed.superAdminEmail': 'admin@example.com',
  'seed.superAdminName': 'QAFCO Super Admin',
  'seed.superAdminPassword': 'strong-password-value',
  'seed.projectContractorSlug': 'ccc',
};

function createHarness(options?: {
  nodeEnv?: string;
  user?: User | null;
  organizations?: Organization[];
  members?: Member[];
  projects?: ProjectEntity[];
  categories?: FindingCategoryEntity[];
}) {
  let user = options?.user ?? null;
  const organizations = options?.organizations ?? [];
  const members = options?.members ?? [];
  const projects = options?.projects ?? [];
  const categories = options?.categories ?? [];

  const usersRepository = {
    findOne: vi.fn(async ({ where }: { where: Partial<User> }) => {
      if (user?.id === where.id || user?.email === where.email) return user;
      return null;
    }),
    update: vi.fn(async (_criteria: unknown, changes: Partial<User>) => {
      if (user) user = Object.assign(user, changes);
      return { affected: 1 };
    }),
  };
  const organizationsRepository = {
    findOne: vi.fn(
      async ({ where }: { where: Partial<Organization> }) =>
        organizations.find(
          (organization) => organization.slug === where.slug,
        ) ?? null,
    ),
    create: vi.fn((values: Partial<Organization>) => values),
    save: vi.fn(async (organization: Organization) => {
      organizations.push(organization);
      return organization;
    }),
  };
  const membersRepository = {
    findOne: vi.fn(
      async ({ where }: { where: Partial<Member> }) =>
        members.find(
          (member) =>
            member.organizationId === where.organizationId &&
            member.userId === where.userId,
        ) ?? null,
    ),
    create: vi.fn((values: Partial<Member>) => values),
    save: vi.fn(async (member: Member) => {
      members.push(member);
      return member;
    }),
    update: vi.fn(async (id: string, changes: Partial<Member>) => {
      const member = members.find((candidate) => candidate.id === id);
      if (member) Object.assign(member, changes);
      return { affected: member ? 1 : 0 };
    }),
  };
  const projectsRepository = {
    findOne: vi.fn(
      async ({ where }: { where: Partial<ProjectEntity> }) =>
        projects.find(
          (project) => project.id === where.id || project.name === where.name,
        ) ?? null,
    ),
    create: vi.fn((values: Partial<ProjectEntity>) => values),
    save: vi.fn(async (project: ProjectEntity) => {
      projects.push(project);
      return project;
    }),
  };
  const categoriesRepository = {
    find: vi.fn(async () => categories),
    create: vi.fn((values: Partial<FindingCategoryEntity>) => values),
    save: vi.fn(async (category: FindingCategoryEntity) => {
      Object.assign(category, { id: `category-${category.slug}` });
      categories.push(category);
      return category;
    }),
  };

  const repositories = new Map([
    [Organization, organizationsRepository],
    [Member, membersRepository],
    [ProjectEntity, projectsRepository],
    [FindingCategoryEntity, categoriesRepository],
  ]);
  const manager = {
    query: vi.fn(),
    getRepository: vi.fn(
      (
        entity:
          | typeof Organization
          | typeof Member
          | typeof ProjectEntity
          | typeof FindingCategoryEntity,
      ) => repositories.get(entity),
    ),
  };
  const dataSource = {
    getRepository: vi.fn(() => usersRepository),
    transaction: vi.fn(
      async (callback: (transactionManager: typeof manager) => Promise<void>) =>
        callback(manager),
    ),
  };
  const configService = {
    get: (key: string) =>
      key === 'app.nodeEnv' ? (options?.nodeEnv ?? 'production') : undefined,
    getOrThrow: (key: string) => {
      const value = configValues[key];
      if (!value) throw new Error(`Missing config value: ${key}`);
      return value;
    },
  };
  const signUpEmail = vi.fn(async () => ({
    user: { id: 'seed-admin-id' },
  }));
  const authService = { api: { signUpEmail } };

  const service = new ProductionBootstrapSeedService(
    dataSource as unknown as DataSource,
    configService as unknown as ConfigService<AllConfigType>,
    authService as unknown as AuthService<ReturnType<typeof createAuth>>,
  );

  return {
    authService,
    dataSource,
    members,
    membersRepository,
    categories,
    categoriesRepository,
    organizations,
    organizationsRepository,
    projects,
    projectsRepository,
    service,
    signUpEmail,
    usersRepository,
  };
}

describe('ProductionBootstrapSeedService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('creates the missing super-admin account, organizations, membership, and project', async () => {
    const {
      dataSource,
      members,
      organizations,
      projects,
      service,
      signUpEmail,
      usersRepository,
    } = createHarness();
    const createdUser = {
      id: 'seed-admin-id',
      email: 'admin@example.com',
      name: 'QAFCO Super Admin',
    } as User;
    usersRepository.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(createdUser);

    await service.onApplicationBootstrap();

    expect(signUpEmail).toHaveBeenCalledWith({
      body: {
        email: 'admin@example.com',
        name: 'QAFCO Super Admin',
        password: 'strong-password-value',
      },
    });
    expect(usersRepository.update).toHaveBeenCalledWith('seed-admin-id', {
      emailVerified: true,
    });
    expect(organizations).toHaveLength(2);
    expect(organizations.map(({ slug, type }) => [slug, type])).toEqual([
      ['qafco', OrganizationType.CLIENT],
      ['ccc', OrganizationType.CONTRACTOR],
    ]);
    expect(members).toHaveLength(1);
    expect(members[0]).toEqual(
      expect.objectContaining({
        organizationId: organizations[0].id,
        userId: 'seed-admin-id',
        role: OrganizationRole.SUPERADMIN,
      }),
    );
    expect(projects).toEqual([
      expect.objectContaining({
        id: PROJECT.id,
        name: PROJECT.name,
        clientId: organizations[0].id,
        contractorId: organizations[1].id,
      }),
    ]);
    expect(dataSource.transaction).toHaveBeenCalledOnce();
  });

  it('seeds the specification categories and environmental subcategories once', async () => {
    const qafco = {
      id: 'qafco-id',
      slug: 'qafco',
      type: OrganizationType.CLIENT,
      active: true,
    } as Organization;
    const ccc = {
      id: 'ccc-id',
      slug: 'ccc',
      type: OrganizationType.CONTRACTOR,
      active: true,
    } as Organization;
    const user = {
      id: 'existing-admin-id',
      email: 'admin@example.com',
      name: 'QAFCO Super Admin',
      emailVerified: true,
    } as User;
    const member = {
      id: 'member-id',
      organizationId: qafco.id,
      userId: user.id,
      role: OrganizationRole.SUPERADMIN,
    } as Member;
    const project = {
      id: PROJECT.id,
      name: PROJECT.name,
      clientId: qafco.id,
      contractorId: ccc.id,
    } as ProjectEntity;
    const customizedCategory = {
      id: 'custom-category-id',
      name: 'Access/Egress - configured by admin',
      slug: 'access-egress',
      type: FindingCategoryType.HAZARD,
      parentId: null,
      active: false,
      sortOrder: 90,
    } as FindingCategoryEntity;
    const { categories, categoriesRepository, service } = createHarness({
      user,
      organizations: [qafco, ccc],
      members: [member],
      projects: [project],
      categories: [customizedCategory],
    });

    await service.onApplicationBootstrap();
    await service.onApplicationBootstrap();

    expect(HAZARD_CATEGORIES).toHaveLength(35);
    expect(ENVIRONMENTAL_CATEGORIES).toHaveLength(6);
    expect(
      ENVIRONMENTAL_CATEGORIES.reduce(
        (total, category) => total + category.subcategories.length,
        0,
      ),
    ).toBe(27);
    expect(categories).toHaveLength(68);
    expect(
      categories.filter(({ type }) => type === FindingCategoryType.HAZARD),
    ).toHaveLength(35);

    const environmentalRoots = categories.filter(
      ({ type, parentId }) =>
        type === FindingCategoryType.ENVIRONMENTAL && parentId === null,
    );
    const environmentalSubcategories = categories.filter(
      ({ type, parentId }) =>
        type === FindingCategoryType.ENVIRONMENTAL && parentId !== null,
    );
    expect(environmentalRoots).toHaveLength(6);
    expect(environmentalSubcategories).toHaveLength(27);

    const airEmissions = environmentalRoots.find(
      ({ slug }) => slug === 'air-emissions',
    );
    expect(airEmissions).toBeDefined();
    expect(
      environmentalSubcategories
        .filter(({ parentId }) => parentId === airEmissions?.id)
        .map(({ slug }) => slug),
    ).toEqual([
      'excessive-noise-emissions',
      'excessive-smoke-emissions',
      'excessive-dust-emissions',
      'poor-indoor-air-quality',
      'excessive-vibration',
      'odor-nuisance-emissions',
    ]);
    expect(customizedCategory).toMatchObject({
      name: 'Access/Egress - configured by admin',
      active: false,
      sortOrder: 90,
    });
    expect(categoriesRepository.save).toHaveBeenCalledTimes(67);
  });

  it('reuses existing records and does not change an existing account password or profile', async () => {
    const qafco = {
      id: 'qafco-id',
      slug: 'qafco',
      type: OrganizationType.CLIENT,
      active: true,
    } as Organization;
    const ccc = {
      id: 'ccc-id',
      slug: 'ccc',
      type: OrganizationType.CONTRACTOR,
      active: true,
    } as Organization;
    const existingUser = {
      id: 'existing-admin-id',
      email: 'admin@example.com',
      name: 'Existing Name',
      emailVerified: true,
    } as User;
    const existingMember = {
      id: 'member-id',
      organizationId: qafco.id,
      userId: existingUser.id,
      role: 'owner,INITIATOR',
    } as Member;
    const project = {
      id: PROJECT.id,
      name: PROJECT.name,
      clientId: qafco.id,
      contractorId: ccc.id,
    } as ProjectEntity;
    const {
      membersRepository,
      organizationsRepository,
      projectsRepository,
      service,
      signUpEmail,
      usersRepository,
    } = createHarness({
      user: existingUser,
      organizations: [qafco, ccc],
      members: [existingMember],
      projects: [project],
    });

    await service.onApplicationBootstrap();
    await service.onApplicationBootstrap();

    expect(signUpEmail).not.toHaveBeenCalled();
    expect(usersRepository.update).not.toHaveBeenCalled();
    expect(membersRepository.update).toHaveBeenCalledOnce();
    expect(membersRepository.update).toHaveBeenCalledWith('member-id', {
      role: 'owner,INITIATOR,SUPERADMIN',
    });
    expect(organizationsRepository.save).not.toHaveBeenCalled();
    expect(membersRepository.save).not.toHaveBeenCalled();
    expect(projectsRepository.save).not.toHaveBeenCalled();
  });

  it('does not seed outside production', async () => {
    const { dataSource, service, signUpEmail } = createHarness({
      nodeEnv: 'development',
    });

    await service.onApplicationBootstrap();

    expect(signUpEmail).not.toHaveBeenCalled();
    expect(dataSource.getRepository).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('verifies an existing bootstrap account without changing its profile', async () => {
    const existingUser = {
      id: 'existing-admin-id',
      email: 'admin@example.com',
      name: 'Existing Name',
      emailVerified: false,
    } as User;
    const { service, signUpEmail, usersRepository } = createHarness({
      user: existingUser,
    });

    await service.onApplicationBootstrap();

    expect(signUpEmail).not.toHaveBeenCalled();
    expect(usersRepository.update).toHaveBeenCalledWith('existing-admin-id', {
      emailVerified: true,
    });
    expect(existingUser.name).toBe('Existing Name');
    expect(existingUser.emailVerified).toBe(true);
  });

  it('rejects a seed organization when its existing type does not match', async () => {
    const qafco = {
      id: 'qafco-id',
      slug: 'qafco',
      type: OrganizationType.CLIENT,
      active: true,
    } as Organization;
    const wrongTypeCcc = {
      id: 'ccc-id',
      slug: 'ccc',
      type: OrganizationType.CLIENT,
      active: true,
    } as Organization;
    const existingUser = {
      id: 'existing-admin-id',
      email: 'admin@example.com',
      emailVerified: true,
    } as User;
    const { membersRepository, projectsRepository, service } = createHarness({
      user: existingUser,
      organizations: [qafco, wrongTypeCcc],
    });

    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'Organization "ccc" exists with type "client", expected "contractor".',
    );
    expect(membersRepository.save).not.toHaveBeenCalled();
    expect(projectsRepository.save).not.toHaveBeenCalled();
  });
});
