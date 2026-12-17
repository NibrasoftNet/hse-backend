import { FilterOperator, PaginateConfig } from 'nestjs-paginate';
import { FindingMasterValueEntity } from '../entities/finding-master-value.entity.js';

export const masterValuesPaginationConfig: PaginateConfig<FindingMasterValueEntity> =
  {
    defaultSortBy: [
      ['sortOrder', 'ASC'],
      ['value', 'ASC'],
    ],
    searchableColumns: ['value'],
    sortableColumns: ['value', 'sortOrder', 'active'],
    maxLimit: 100,
    filterableColumns: { active: [FilterOperator.EQ] },
  };
