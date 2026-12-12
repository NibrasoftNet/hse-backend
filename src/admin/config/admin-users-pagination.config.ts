import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { Member } from '../../auth/entities/member.entity.js';

export const adminUsersPaginationConfig: PaginateConfig<Member> = {
  defaultSortBy: [['createdAt', 'DESC']],
  relations: { user: true, organization: true },
  searchableColumns: ['user.name', 'user.email', 'organization.name'],
  sortableColumns: ['createdAt', 'user.name', 'user.email'],
  maxLimit: 100,
  filterableColumns: {
    organizationId: [FilterOperator.EQ],
    role: [FilterOperator.EQ],
  },
};
