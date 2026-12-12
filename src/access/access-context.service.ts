import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { createAuth } from '../auth/create-auth.js';
import { Member } from '../auth/entities/member.entity.js';
import type { OrganizationType } from '../auth/organization/organization.constants.js';
import {
  OrganizationRole,
  parseRoleList,
} from '../auth/organization/organization.constants.js';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { ProjectEntity } from '../projects/entities/project.entity.js';

export type RequestAccessContext = {
  userId: string;
  organizationId: string;
  organizationType: OrganizationType;
  roles: string[];
  contractorOrganizationId: string | null;
};

export type AppSession = UserSession<ReturnType<typeof createAuth>>;

@Injectable()
export class AccessContextService {
  constructor(
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
  ) {}

  async fromSession(session: AppSession): Promise<RequestAccessContext> {
    const organizationId = session.session.activeOrganizationId;
    if (!organizationId) {
      throw new ForbiddenException('An active organization is required.');
    }

    const membership = await this.membersRepository.findOne({
      where: { userId: session.user.id, organizationId },
      relations: { organization: true },
    });
    if (!membership) {
      throw new ForbiddenException(
        'You are not a member of the active organization.',
      );
    }
    if (!membership.organization.active) {
      throw new ForbiddenException(
        'This organization is deactivated.',
      );
    }

    return {
      userId: session.user.id,
      organizationId,
      organizationType: membership.organization.type as OrganizationType,
      roles: parseRoleList(membership.role),
      contractorOrganizationId:
        membership.organization.type === 'contractor' ? organizationId : null,
    };
  }

  assertProjectAccess(
    context: RequestAccessContext,
    project: Pick<ProjectEntity, 'clientId' | 'contractorId'>,
  ): void {
    // The platform Super Admin administers every project, regardless of the
    // organization that owns the client or contractor side.
    if (context.roles.includes(OrganizationRole.SUPERADMIN)) {
      return;
    }

    if (
      project.clientId !== context.organizationId &&
      project.contractorId !== context.organizationId
    ) {
      throw new ForbiddenException('You do not have access to this project.');
    }
  }

  assertProjectMutationUnavailable(): never {
    throw new ForbiddenException(
      'Generic project administration is outside the MVP administration boundary.',
    );
  }
}
