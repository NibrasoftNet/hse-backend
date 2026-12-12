import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { ProjectInvitationEntity } from '../entities/project-invitation.entity.js';

export const invitationsPaginationConfig: PaginateConfig<ProjectInvitationEntity> = {
  defaultSortBy: [['createdAt', 'DESC']],
  relations: { organization: true },
  searchableColumns: ['email'],
  sortableColumns: ['createdAt', 'expiresAt', 'email', 'status', 'role'],
  maxLimit: 100,
  filterableColumns: {
    status: [FilterOperator.EQ],
    role: [FilterOperator.EQ],
    organizationId: [FilterOperator.EQ],
  },
};
