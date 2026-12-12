import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { QueryFailedError, type Repository } from 'typeorm';
import { Organization } from '../auth/entities/organization.entity.js';
import {
  OrganizationType,
  QAFCO_ORGANIZATION_SLUG,
} from '../auth/organization/organization.constants.js';
import { AuditService } from './audit.service.js';
import type {
  CreateAdminOrganizationDto,
  UpdateAdminOrganizationDto,
} from './dto/admin-organization.dto.js';
import { adminOrganizationsPaginationConfig } from './config/admin-organizations-pagination.config.js';

function isSlugConflict(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === '23505'
  );
}

@Injectable()
export class AdminOrganizationsService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizations: Repository<Organization>,
    private readonly audit: AuditService,
  ) {}

  findAll(): Promise<Organization[]> {
    return this.organizations.find({ order: { createdAt: 'DESC' } });
  }

  findAllPaginated(query: PaginateQuery): Promise<Paginated<Organization>> {
    return paginate(query, this.organizations, adminOrganizationsPaginationConfig);
  }

  async findOne(id: string): Promise<Organization> {
    const organization = await this.organizations.findOne({ where: { id } });
    if (!organization) throw new NotFoundException('Organization not found.');
    return organization;
  }

  async create(
    dto: CreateAdminOrganizationDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<Organization> {
    if (!Object.values(OrganizationType).includes(dto.type)) {
      throw new BadRequestException('Organization type is invalid.');
    }

    const organization = this.organizations.create({
      id: randomUUID(),
      name: dto.name.trim(),
      slug: dto.slug.trim().toLowerCase(),
      type: dto.type,
      logo: dto.logo ?? null,
      createdAt: new Date(),
      metadata: null,
      active: true,
    });

    try {
      await this.organizations.save(organization);
    } catch (error) {
      if (isSlugConflict(error)) {
        throw new ConflictException('An organization with this slug already exists.');
      }
      throw error;
    }

    await this.audit.record({
      actorUserId,
      action: 'admin.organization.created',
      resourceType: 'organization',
      resourceId: organization.id,
      endpoint,
      payload: { name: organization.name, slug: organization.slug, type: organization.type },
    });
    return organization;
  }

  async update(
    id: string,
    dto: UpdateAdminOrganizationDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<Organization> {
    const organization = await this.findOne(id);
    if (
      organization.slug === QAFCO_ORGANIZATION_SLUG &&
      dto.slug !== undefined &&
      dto.slug.trim().toLowerCase() !== QAFCO_ORGANIZATION_SLUG
    ) {
      throw new BadRequestException(
        'The platform QAFCO organization slug cannot be changed.',
      );
    }
    const previous = {
      name: organization.name,
      slug: organization.slug,
      logo: organization.logo,
    };
    const next = {
      ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
      ...(dto.slug === undefined
        ? {}
        : { slug: dto.slug.trim().toLowerCase() }),
      ...(dto.logo === undefined ? {} : { logo: dto.logo }),
    };

    if (Object.keys(next).length === 0) return organization;

    try {
      const result = await this.organizations.update({ id }, next);
      if (!result.affected) throw new NotFoundException('Organization not found.');
    } catch (error) {
      if (isSlugConflict(error)) {
        throw new ConflictException('An organization with this slug already exists.');
      }
      throw error;
    }

    const updated = await this.findOne(id);
    await this.audit.record({
      actorUserId,
      action: 'admin.organization.updated',
      resourceType: 'organization',
      resourceId: id,
      endpoint,
      payload: {
        previous,
        current: {
          name: updated.name,
          slug: updated.slug,
          logo: updated.logo,
        },
      },
    });
    return updated;
  }

  async setActive(
    id: string,
    active: boolean,
    actorUserId: string,
    endpoint?: string,
  ): Promise<Organization> {
    const organization = await this.findOne(id);
    if (!active && organization.slug === QAFCO_ORGANIZATION_SLUG) {
      throw new BadRequestException(
        'The platform QAFCO organization cannot be deactivated.',
      );
    }
    if (organization.active === active) return organization;

    await this.organizations.update({ id }, { active });
    const updated = await this.findOne(id);
    await this.audit.record({
      actorUserId,
      action: active
        ? 'admin.organization.activated'
        : 'admin.organization.deactivated',
      resourceType: 'organization',
      resourceId: id,
      endpoint,
      payload: { previousActive: organization.active, newActive: active },
    });
    return updated;
  }
}
