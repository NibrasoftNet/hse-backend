import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { AreaEntity } from '../entities/area.entity.js';

export const areasPaginationConfig: PaginateConfig<AreaEntity> = {
  defaultSortBy: [['sortOrder', 'ASC'], ['name', 'ASC']],
  relations: { parent: true },
  searchableColumns: ['name'],
  sortableColumns: ['name', 'sortOrder', 'active'],
  maxLimit: 100,
  filterableColumns: {
    active: [FilterOperator.EQ],
    parentId: [FilterOperator.EQ],
  },
};
