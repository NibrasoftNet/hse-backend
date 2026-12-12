import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { runWithTransaction } from '@better-auth/core/context';
import { randomUUID } from 'node:crypto';
import type { Repository } from 'typeorm';
import type { createAuth } from '../auth/create-auth.js';
import { Member } from '../auth/entities/member.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { Session } from '../auth/entities/session.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { assertOrganizationRoleAssignments } from '../auth/organization/organization.constants.js';
import { AuditService } from './audit.service.js';
import type {
  AdminUserQueryDto,
  CreateAdminUserDto,
  UpdateAdminUserDto,
} from './dto/admin-user.dto.js';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { adminUsersPaginationConfig } from './config/admin-users-pagination.config.js';

@Injectable()
export class AdminUsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Organization)
    private readonly organizationsRepository: Repository<Organization>,
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
    @InjectRepository(Session)
    private readonly sessionsRepository: Repository<Session>,
    private readonly authService: AuthService<ReturnType<typeof createAuth>>,
    private readonly auditService: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  async list(query: AdminUserQueryDto): Promise<Member[]> {
    return this.membersRepository.find({
      where: query.organizationId
        ? { organizationId: query.organizationId }
        : undefined,
      relations: { user: true, organization: true },
      order: { createdAt: 'DESC' },
    });
  }

  listPaginated(
    query: PaginateQuery,
    organizationId?: string,
  ): Promise<Paginated<Member>> {
    return paginate(query, this.membersRepository, {
      ...adminUsersPaginationConfig,
      where: organizationId ? { organizationId } : undefined,
    });
  }

  async get(id: string): Promise<User & { memberships: Member[] }> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const memberships = await this.membersRepository.find({
      where: { userId: id },
      relations: { organization: true },
    });
    return Object.assign(user, { memberships });
  }

  async create(
    dto: CreateAdminUserDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<User & { memberships: Member[] }> {
    const organization = await this.findOrganization(dto.organizationId);
    assertOrganizationRoleAssignments(organization, [dto.role]);

    const email = dto.email.toLowerCase();
    const existing = await this.usersRepository.findOne({ where: { email } });
    if (existing) {
      throw new BadRequestException('A user with this email already exists.');
    }

    const poolFields = {
      active: true,
      departmentFunction: dto.departmentFunction,
      areaOfResponsibility: dto.areaOfResponsibility,
      certificationCompetency: dto.certificationCompetency,
      shiftRoster: dto.shiftRoster,
      poolIncluded: dto.poolIncluded ?? false,
      poolExcluded: dto.poolExcluded ?? false,
    };
    const authContext = await this.authService.instance.$context;
    const userId = await runWithTransaction(authContext.adapter, async () => {
      const signUp = await this.authService.api.signUpEmail({
        body: {
          name: dto.name,
          email,
          password: dto.password,
          ...poolFields,
        },
      });

      await authContext.adapter.update({
        model: 'user',
        where: [{ field: 'id', value: signUp.user.id }],
        update: { emailVerified: true },
      });
      await authContext.adapter.create({
        model: 'member',
        forceAllowId: true,
        data: {
          id: randomUUID(),
          organizationId: organization.id,
          userId: signUp.user.id,
          role: dto.role,
          createdAt: new Date(),
        },
      });
      return signUp.user.id;
    });

    await this.auditService.record({
      actorUserId,
      action: 'admin.user.created',
      resourceType: 'user',
      resourceId: userId,
      endpoint,
      payload: { organizationId: organization.id, role: dto.role },
    });
    return this.get(userId);
  }

  async update(
    id: string,
    dto: UpdateAdminUserDto,
    actorUserId: string,
    endpoint?: string,
  ): Promise<User & { memberships: Member[] }> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (dto.name !== undefined) {
      user.name = dto.name;
    }
    Object.assign(user, {
      departmentFunction: dto.departmentFunction ?? user.departmentFunction,
      areaOfResponsibility:
        dto.areaOfResponsibility ?? user.areaOfResponsibility,
      certificationCompetency:
        dto.certificationCompetency ?? user.certificationCompetency,
      shiftRoster: dto.shiftRoster ?? user.shiftRoster,
      poolIncluded: dto.poolIncluded ?? user.poolIncluded,
      poolExcluded: dto.poolExcluded ?? user.poolExcluded,
    });
    await this.usersRepository.save(user);

    let previousRole: string | undefined;
    if (dto.role !== undefined || dto.organizationId !== undefined) {
      const memberships = await this.membersRepository.find({
        where: {
          userId: id,
          ...(dto.organizationId ? { organizationId: dto.organizationId } : {}),
        },
        relations: { organization: true },
      });
      if (memberships.length === 0) {
        throw new NotFoundException('Organization membership not found.');
      }
      if (memberships.length > 1) {
        throw new BadRequestException(
          'organizationId is required to update a user with multiple memberships.',
        );
      }
      const membership = memberships[0];

      if (dto.role !== undefined) {
        assertOrganizationRoleAssignments(membership.organization, [dto.role]);
        previousRole = membership.role;
        membership.role = dto.role;
        await this.membersRepository.save(membership);
      }
    }

    await this.auditService.record({
      actorUserId,
      action: 'admin.user.updated',
      resourceType: 'user',
      resourceId: id,
      endpoint,
      payload: {
        organizationId: dto.organizationId,
        previousRole,
        newRole: dto.role,
        changedFields: Object.keys(dto),
      },
    });
    return this.get(id);
  }

  async setActive(
    id: string,
    active: boolean,
    actorUserId: string,
    endpoint?: string,
  ): Promise<User & { memberships: Member[] }> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const previousActive = user.active;
    user.active = active;
    await this.usersRepository.save(user);

    let revokedSessions = 0;
    if (!active) {
      const result = await this.sessionsRepository.delete({ userId: id });
      revokedSessions = result.affected ?? 0;
      const memberships = await this.membersRepository.find({
        where: { userId: id },
      });
      this.events.emit('user.disabled', {
        userId: id,
        organizationIds: memberships.map((member) => member.organizationId),
        occurredAt: new Date().toISOString(),
      });
    }

    await this.auditService.record({
      actorUserId,
      action: active ? 'admin.user.activated' : 'admin.user.deactivated',
      resourceType: 'user',
      resourceId: id,
      endpoint,
      payload: { previousActive, newActive: active, revokedSessions },
    });
    return this.get(id);
  }

  private async findOrganization(id: string): Promise<Organization> {
    const organization = await this.organizationsRepository.findOne({
      where: { id },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    if (!organization.active) {
      throw new BadRequestException(
        'Cannot create or assign a user in a deactivated organization.',
      );
    }
    return organization;
  }
}
