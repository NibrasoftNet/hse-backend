import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes, randomUUID } from 'node:crypto';
import { In } from 'typeorm';
import { runWithTransaction } from '@better-auth/core/context';
import { AuditService } from '../admin/audit.service.js';
import type { Repository } from 'typeorm';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { Member } from '../auth/entities/member.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { User } from '../auth/entities/user.entity.js';
import type { createAuth } from '../auth/create-auth.js';
import {
  OrganizationRole,
  OrganizationType,
  assertOrganizationType,
  assertRolesAllowedForOrganization,
} from '../auth/organization/organization.constants.js';
import { MailService } from '../mail/mail.service.js';
import { ProjectEntity } from '../projects/entities/project.entity.js';
import { ProjectMemberEntity } from '../projects/entities/project-member.entity.js';
import type { AcceptProjectInvitationDto } from './dto/accept-project-invitation.dto.js';
import type { CreateProjectInvitationDto } from './dto/create-project-invitation.dto.js';
import { ProjectInvitationEntity } from './entities/project-invitation.entity.js';
import { ProjectInvitationStatus } from '@/invitations/invitation.enum.js';
import { paginate, type Paginated, type PaginateQuery } from 'nestjs-paginate';
import { invitationsPaginationConfig } from './config/invitations-pagination.config.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    @InjectRepository(ProjectInvitationEntity)
    private readonly invitationsRepository: Repository<ProjectInvitationEntity>,
    @InjectRepository(ProjectMemberEntity)
    private readonly projectMembersRepository: Repository<ProjectMemberEntity>,
    @InjectRepository(ProjectEntity)
    private readonly projectsRepository: Repository<ProjectEntity>,
    @InjectRepository(Organization)
    private readonly organizationsRepository: Repository<Organization>,
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly authService: AuthService<ReturnType<typeof createAuth>>,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  findAll(): Promise<ProjectInvitationEntity[]> {
    return this.invitationsRepository.find({
      relations: { organization: true },
      order: { createdAt: 'DESC' },
    });
  }

  findAllPaginated(
    query: PaginateQuery,
  ): Promise<Paginated<ProjectInvitationEntity>> {
    return paginate(
      query,
      this.invitationsRepository,
      invitationsPaginationConfig,
    );
  }

  async createInvitation(
    dto: CreateProjectInvitationDto,
    invitedById: string,
    endpoint?: string,
  ): Promise<{
    invitation: ProjectInvitationEntity;
    acceptUrl: string;
    emailSent: boolean;
  }> {
    const organization = await this.organizationsRepository.findOne({
      where: { id: dto.organizationId },
    });

    if (!organization) {
      throw new NotFoundException(
        `Organization ${dto.organizationId} was not found.`,
      );
    }
    if (!organization.active) {
      throw new BadRequestException(
        'Cannot invite users to a deactivated organization.',
      );
    }

    let organizationType: OrganizationType;
    try {
      organizationType = assertOrganizationType(organization.type);
      assertRolesAllowedForOrganization(organizationType, [dto.role]);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid organization role.',
      );
    }

    const projectIds = Array.from(new Set(dto.projectIds));
    const projects = await this.projectsRepository.find({
      where: { id: In(projectIds) },
    });

    if (projects.length !== projectIds.length) {
      throw new NotFoundException('One or more projects were not found.');
    }

    for (const project of projects) {
      if (
        project.clientId !== organization.id &&
        project.contractorId !== organization.id
      ) {
        throw new BadRequestException(
          `Project ${project.id} does not belong to organization ${organization.name}.`,
        );
      }
    }

    // Existing organization members may also be invited to additional
    // projects; acceptance only adds project assignments for them and never
    // changes their existing organization role.
    const invitation = await this.invitationsRepository.save(
      this.invitationsRepository.create({
        token: randomBytes(32).toString('hex'),
        email: dto.email.toLowerCase(),
        organizationId: organization.id,
        role: dto.role,
        projectIds,
        status: ProjectInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        invitedById,
        acceptedAt: null,
      }),
    );

    await this.auditService.record({
      actorUserId: invitedById,
      action: 'admin.invitation.created',
      resourceType: 'project_invitation',
      resourceId: invitation.id,
      endpoint,
      payload: { organizationId: organization.id, role: invitation.role },
    });

    const acceptUrl = this.buildAcceptUrl(
      invitation.token,
      organizationType,
      invitation.role,
    );
    const emailSent = await this.sendInvitationEmail(
      invitation,
      organization.name,
      acceptUrl,
      projects.map((project) => project.name),
    );

    return { invitation, acceptUrl, emailSent };
  }

  async previewInvitation(token: string): Promise<ProjectInvitationEntity> {
    const invitation = await this.invitationsRepository.findOne({
      where: { token },
      relations: { organization: true },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }

    return invitation;
  }

  async resendInvitation(
    id: string,
    invitedById: string,
    endpoint?: string,
  ): Promise<{
    invitation: ProjectInvitationEntity;
    acceptUrl: string;
    emailSent: boolean;
  }> {
    const invitation = await this.invitationsRepository.findOne({
      where: { id },
      relations: { organization: true },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    if (invitation.status !== ProjectInvitationStatus.PENDING) {
      throw new BadRequestException('Only a pending invitation can be resent.');
    }

    const projects = await this.projectsRepository.find({
      where: { id: In(invitation.projectIds) },
    });
    invitation.token = randomBytes(32).toString('hex');
    invitation.expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
    invitation.invitedById = invitedById;
    await this.invitationsRepository.save(invitation);

    await this.auditService.record({
      actorUserId: invitedById,
      action: 'admin.invitation.resent',
      resourceType: 'project_invitation',
      resourceId: invitation.id,
      endpoint,
      payload: { expiresAt: invitation.expiresAt.toISOString() },
    });

    const acceptUrl = this.buildAcceptUrl(
      invitation.token,
      assertOrganizationType(invitation.organization.type),
      invitation.role,
    );
    const emailSent = await this.sendInvitationEmail(
      invitation,
      invitation.organization.name,
      acceptUrl,
      projects.map((project) => project.name),
    );

    return { invitation, acceptUrl, emailSent };
  }

  async revokeInvitation(
    id: string,
    actorUserId: string,
    endpoint?: string,
  ): Promise<ProjectInvitationEntity> {
    const invitation = await this.invitationsRepository.findOne({
      where: { id },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    if (invitation.status !== ProjectInvitationStatus.PENDING) {
      throw new BadRequestException(
        'Only a pending invitation can be revoked.',
      );
    }

    invitation.status = ProjectInvitationStatus.REVOKED;
    await this.invitationsRepository.save(invitation);
    await this.auditService.record({
      actorUserId,
      action: 'admin.invitation.revoked',
      resourceType: 'project_invitation',
      resourceId: invitation.id,
      endpoint,
    });
    return invitation;
  }

  async acceptInvitation(dto: AcceptProjectInvitationDto): Promise<{
    userId: string;
    organizationId: string;
    projectIds: string[];
    accountCreated: boolean;
  }> {
    const authContext = await this.authService.instance.$context;

    return runWithTransaction(authContext.adapter, async () => {
      const adapter = authContext.adapter;
      const invitation = (await adapter.findOne({
        model: 'project_invitation',
        where: [{ field: 'token', value: dto.token }],
      })) as ProjectInvitationEntity | null;

      if (!invitation) {
        throw new NotFoundException('Invitation not found.');
      }

      if (invitation.status !== ProjectInvitationStatus.PENDING) {
        throw new BadRequestException(
          `Invitation is already ${invitation.status}.`,
        );
      }

      if (invitation.expiresAt.getTime() < Date.now()) {
        throw new BadRequestException('Invitation has expired.');
      }

      const organization = await this.organizationsRepository.findOne({
        where: { id: invitation.organizationId },
      });
      if (!organization || !organization.active) {
        throw new BadRequestException(
          'This invitation belongs to a deactivated organization.',
        );
      }

      const email = invitation.email.toLowerCase();
      const existingUser = (await adapter.findOne({
        model: 'user',
        where: [{ field: 'email', value: email }],
      })) as User | null;

      let userId: string;
      let accountCreated = false;

      if (existingUser) {
        try {
          await this.authService.api.signInEmail({
            body: { email, password: dto.password },
          });
        } catch {
          throw new UnauthorizedException(
            'Invalid password for the existing account.',
          );
        }
        userId = existingUser.id;
      } else {
        const signUp = await this.authService.api.signUpEmail({
          body: {
            email,
            password: dto.password,
            name: dto.name ?? email.split('@')[0],
          },
        });
        userId = signUp.user.id;
        accountCreated = true;
      }

      await adapter.update({
        model: 'user',
        where: [{ field: 'id', value: userId }],
        update: { emailVerified: true },
      });

      const existingMember = await adapter.findOne({
        model: 'member',
        where: [
          { field: 'organizationId', value: invitation.organizationId },
          { field: 'userId', value: userId },
        ],
      });

      if (!existingMember) {
        await adapter.create({
          model: 'member',
          forceAllowId: true,
          data: {
            id: randomUUID(),
            organizationId: invitation.organizationId,
            userId,
            role: invitation.role,
            createdAt: new Date(),
          },
        });
      }

      const rawProjectIds: unknown = invitation.projectIds;
      const projectIds =
        typeof rawProjectIds === 'string'
          ? rawProjectIds.split(',').filter(Boolean)
          : (rawProjectIds as string[]);

      for (const projectId of projectIds) {
        const existingAssignment = await adapter.findOne({
          model: 'project_member',
          where: [
            { field: 'projectId', value: projectId },
            { field: 'userId', value: userId },
          ],
        });

        if (!existingAssignment) {
          await adapter.create({
            model: 'project_member',
            forceAllowId: true,
            data: { id: randomUUID(), projectId, userId },
          });
        }
      }

      const acceptedCount = await adapter.updateMany({
        model: 'project_invitation',
        where: [
          { field: 'token', value: invitation.token },
          { field: 'status', value: ProjectInvitationStatus.PENDING },
        ],
        update: {
          status: ProjectInvitationStatus.ACCEPTED,
          acceptedAt: new Date(),
        },
      });

      if (acceptedCount !== 1) {
        throw new BadRequestException(
          'Invitation was already accepted by another request.',
        );
      }

      return {
        userId,
        organizationId: invitation.organizationId,
        projectIds,
        accountCreated,
      };
    });
  }

  private buildAcceptUrl(
    token: string,
    organizationType: OrganizationType,
    role: string,
  ): string {
    const configuredFrontendDomain =
      role === OrganizationRole.SUPERADMIN
        ? this.configService.get<string>('app.frontendDomain', {
            infer: true,
          })
        : organizationType === OrganizationType.CLIENT
          ? this.configService.get<string>('app.clientFrontendUrl', {
              infer: true,
            })
          : this.configService.get<string>('app.contractorFrontendUrl', {
              infer: true,
            });
    const frontendDomain = (
      configuredFrontendDomain ??
      (organizationType === OrganizationType.CLIENT
        ? 'http://localhost:4002'
        : 'http://localhost:4003')
    ).replace(/\/$/, '');

    return `${frontendDomain}/accept-invitation?token=${encodeURIComponent(token)}`;
  }

  private async sendInvitationEmail(
    invitation: ProjectInvitationEntity,
    organizationName: string,
    acceptUrl: string,
    projectNames: string[],
  ): Promise<boolean> {
    try {
      await this.mailService.sendProjectInvitation(invitation.email, {
        organizationName,
        role: invitation.role,
        projectNames,
        acceptUrl,
        expiresAt: invitation.expiresAt,
      });
      return true;
    } catch (error) {
      // Invitations must still be usable when SMTP is not configured (for
      // example, local development without Maildev).
      this.logger.warn(
        `Invitation email could not be sent to ${invitation.email}: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      return false;
    }
  }
}
