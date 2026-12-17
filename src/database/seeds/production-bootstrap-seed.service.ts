import { Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import type { AllConfigType } from '../../config/config.type.js';
import type { createAuth } from '../../auth/create-auth.js';
import { Member } from '../../auth/entities/member.entity.js';
import { Organization } from '../../auth/entities/organization.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import {
  OrganizationRole,
  OrganizationType,
  QAFCO_ORGANIZATION_SLUG,
  parseRoleList,
} from '../../auth/organization/organization.constants.js';
import { ProjectEntity } from '../../projects/entities/project.entity.js';
import {
  FindingCategoryEntity,
  FindingCategoryType,
} from '../../findings-categories/entities/finding-category.entity.js';
import { PROJECT } from './master-data/master-data.values.js';
import {
  ENVIRONMENTAL_CATEGORIES,
  HAZARD_CATEGORIES,
} from './finding-category-seed-data.js';

const PRODUCTION_SEED_LOCK = 'qafco-hse-production-bootstrap-seed';

const SEED_ORGANIZATIONS = [
  {
    name: 'Qatar Fertiliser Company (QAFCO)',
    slug: QAFCO_ORGANIZATION_SLUG,
    type: OrganizationType.CLIENT,
  },
  {
    name: 'Consolidated Contractors Company (CCC)',
    slug: 'ccc',
    type: OrganizationType.CONTRACTOR,
  },
] as const;

export class ProductionBootstrapSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductionBootstrapSeedService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService<AllConfigType>,
    private readonly authService: AuthService<ReturnType<typeof createAuth>>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (
      this.configService.get('app.nodeEnv', { infer: true }) !== 'production'
    ) {
      return;
    }

    const email = this.configService
      .getOrThrow('seed.superAdminEmail', { infer: true })
      .trim()
      .toLowerCase();
    const name = this.configService
      .getOrThrow('seed.superAdminName', { infer: true })
      .trim();
    const password = this.configService.getOrThrow('seed.superAdminPassword', {
      infer: true,
    });
    const projectContractorSlug = this.configService
      .getOrThrow('seed.projectContractorSlug', { infer: true })
      .trim();

    const superAdmin = await this.ensureSuperAdminAccount(
      email,
      name,
      password,
    );

    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        PRODUCTION_SEED_LOCK,
      ]);

      const organizations = manager.getRepository(Organization);
      const qafco = await this.ensureOrganization(
        organizations,
        SEED_ORGANIZATIONS[0],
      );
      const ccc = await this.ensureOrganization(
        organizations,
        SEED_ORGANIZATIONS[1],
      );
      const projectContractor = await organizations.findOne({
        where: { slug: projectContractorSlug },
      });

      if (
        !projectContractor ||
        projectContractor.type !== OrganizationType.CONTRACTOR
      ) {
        throw new Error(
          `SEED_PROJECT_CONTRACTOR_SLUG must identify an existing contractor organization; received "${projectContractorSlug}".`,
        );
      }

      if (!qafco.active || !ccc.active || !projectContractor.active) {
        throw new Error(
          'The production seed requires active QAFCO and contractor organizations.',
        );
      }

      await this.ensureSuperAdminMembership(manager, qafco, superAdmin);
      await this.ensureProject(manager, qafco, projectContractor);
      const createdCategories = await this.ensureFindingCategories(manager);
      this.logger.log(
        `Finding categories are ready (${createdCategories} created).`,
      );
    });

    this.logger.log('Production bootstrap seed data is ready.');
  }

  private async ensureSuperAdminAccount(
    email: string,
    name: string,
    password: string,
  ): Promise<User> {
    const users = this.dataSource.getRepository(User);
    const existing = await users.findOne({ where: { email } });
    if (existing) {
      return this.ensureEmailVerified(users, existing);
    }

    let createdUserId: string;
    try {
      const result = await this.authService.api.signUpEmail({
        body: { email, name, password },
      });
      createdUserId = result.user.id;
    } catch (error: unknown) {
      const racedUser = await users.findOne({ where: { email } });
      if (racedUser) {
        return this.ensureEmailVerified(users, racedUser);
      }

      throw error;
    }

    await users.update(createdUserId, { emailVerified: true });
    const created = await users.findOne({ where: { id: createdUserId } });
    if (!created) {
      throw new Error(
        'Better Auth created the seed account but it was not found.',
      );
    }
    created.emailVerified = true;

    return created;
  }

  private async ensureEmailVerified(
    users: Repository<User>,
    user: User,
  ): Promise<User> {
    if (user.emailVerified) {
      return user;
    }

    await users.update(user.id, { emailVerified: true });
    user.emailVerified = true;
    return user;
  }

  private async ensureOrganization(
    organizations: Repository<Organization>,
    seedOrganization: (typeof SEED_ORGANIZATIONS)[number],
  ): Promise<Organization> {
    const existing = await organizations.findOne({
      where: { slug: seedOrganization.slug },
    });
    if (existing) {
      if (existing.type !== seedOrganization.type) {
        throw new Error(
          `Organization "${seedOrganization.slug}" exists with type "${existing.type}", expected "${seedOrganization.type}".`,
        );
      }

      return existing;
    }

    return organizations.save(
      organizations.create({
        id: randomUUID(),
        name: seedOrganization.name,
        slug: seedOrganization.slug,
        type: seedOrganization.type,
        logo: null,
        metadata: null,
        createdAt: new Date(),
        active: true,
      }),
    );
  }

  private async ensureSuperAdminMembership(
    manager: EntityManager,
    organization: Organization,
    user: User,
  ): Promise<void> {
    const members = manager.getRepository(Member);
    const existing = await members.findOne({
      where: { organizationId: organization.id, userId: user.id },
    });

    if (existing) {
      const roles = parseRoleList(existing.role);
      if (!roles.includes(OrganizationRole.SUPERADMIN)) {
        await members.update(existing.id, {
          role: [...roles, OrganizationRole.SUPERADMIN].join(','),
        });
      }
      return;
    }

    await members.save(
      members.create({
        id: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
        role: OrganizationRole.SUPERADMIN,
        createdAt: new Date(),
      }),
    );
  }

  private async ensureProject(
    manager: EntityManager,
    client: Organization,
    contractor: Organization,
  ): Promise<void> {
    const projects = manager.getRepository(ProjectEntity);
    const existingById = await projects.findOne({
      where: { id: PROJECT.id },
      withDeleted: true,
    });
    if (existingById) {
      return;
    }

    const existingByName = await projects.findOne({
      where: { name: PROJECT.name },
      withDeleted: true,
    });
    if (existingByName) {
      throw new Error(
        `Project ${PROJECT.name} exists with ID ${existingByName.id}; expected ${PROJECT.id}. Reconcile the existing project before seeding production data.`,
      );
    }

    await projects.save(
      projects.create({
        id: PROJECT.id,
        name: PROJECT.name,
        description:
          'QatarEnergy Urea Project execution-phase HSE findings management.',
        active: true,
        location: PROJECT.location,
        clientId: client.id,
        contractorId: contractor.id,
      }),
    );
  }

  private async ensureFindingCategories(
    manager: EntityManager,
  ): Promise<number> {
    const categories = manager.getRepository(FindingCategoryEntity);
    const existing = await categories.find({ withDeleted: true });
    const categoriesBySlug = new Map(
      existing.map((category) => [category.slug, category]),
    );
    let createdCount = 0;

    const ensureCategory = async (
      data: { name: string; slug: string },
      type: FindingCategoryType,
      parentId: string | null,
      sortOrder: number,
    ): Promise<FindingCategoryEntity> => {
      const existingCategory = categoriesBySlug.get(data.slug);
      if (existingCategory) {
        return existingCategory;
      }

      const category = await categories.save(
        categories.create({
          name: data.name,
          slug: data.slug,
          type,
          parentId,
          active: true,
          sortOrder,
        }),
      );
      categoriesBySlug.set(category.slug, category);
      createdCount += 1;
      return category;
    };

    for (const [sortOrder, data] of HAZARD_CATEGORIES.entries()) {
      await ensureCategory(data, FindingCategoryType.HAZARD, null, sortOrder);
    }

    for (const [sortOrder, data] of ENVIRONMENTAL_CATEGORIES.entries()) {
      const parent = await ensureCategory(
        data,
        FindingCategoryType.ENVIRONMENTAL,
        null,
        sortOrder,
      );

      for (const [
        subcategorySortOrder,
        subcategory,
      ] of data.subcategories.entries()) {
        await ensureCategory(
          subcategory,
          FindingCategoryType.ENVIRONMENTAL,
          parent.id,
          subcategorySortOrder,
        );
      }
    }

    return createdCount;
  }
}
