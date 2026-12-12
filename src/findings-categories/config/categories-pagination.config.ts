import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { FindingCategoryEntity } from '../entities/finding-category.entity.js';

export const categoriesPaginationConfig: PaginateConfig<FindingCategoryEntity> = {
  defaultSortBy: [['type', 'ASC'], ['sortOrder', 'ASC'], ['name', 'ASC']],
  relations: { parent: true },
  searchableColumns: ['name', 'slug'],
  sortableColumns: ['name', 'type', 'sortOrder', 'active'],
  maxLimit: 100,
  filterableColumns: {
    type: [FilterOperator.EQ],
    active: [FilterOperator.EQ],
    parentId: [FilterOperator.EQ],
  },
};
