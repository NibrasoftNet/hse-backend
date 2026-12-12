import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { Organization } from '../../auth/entities/organization.entity.js';

export const adminOrganizationsPaginationConfig: PaginateConfig<Organization> = {
  defaultSortBy: [['createdAt', 'DESC']],
  searchableColumns: ['name', 'slug'],
  sortableColumns: ['createdAt', 'name', 'slug', 'type', 'active'],
  maxLimit: 100,
  loadEagerRelations: true,
  filterableColumns: {
    type: [FilterOperator.EQ],
    active: [FilterOperator.EQ],
  },
};
