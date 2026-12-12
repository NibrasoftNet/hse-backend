import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { ProjectEntity } from '../entities/project.entity.js';

export const projectsPaginationConfig: PaginateConfig<ProjectEntity> = {
  defaultSortBy: [['createdAt', 'DESC']],
  relations: { client: true, contractor: true },
  searchableColumns: ['name', 'location'],
  sortableColumns: ['createdAt', 'updatedAt', 'name', 'active'],
  maxLimit: 100,
  filterableColumns: {
    active: [FilterOperator.EQ],
    clientId: [FilterOperator.EQ],
    contractorId: [FilterOperator.EQ],
  },
};
