import { FilterOperator, FilterSuffix, PaginateConfig } from 'nestjs-paginate';
import { FindingEntity } from '../entities/finding.entity.js';

export const findingsPaginationConfig: PaginateConfig<FindingEntity> = {
  defaultSortBy: [['createdAt', 'DESC']],
  searchableColumns: ['recordNumber', 'place', 'description', 'findingType'],
  sortableColumns: [
    'createdAt',
    'updatedAt',
    'findingDateTime',
    'targetDateTime',
    'recordNumber',
    'status',
  ],
  maxLimit: 100,
  loadEagerRelations: false,
  relations: {
    area: true,
    category: true,
    subcategory: true,
    contractor: true,
    observer: true,
    project: true,
    // The file relation has to travel with the attachment: the register and
    // the queues show the evidence metadata of every listed record.
    attachments: { file: true },
  },
  filterableColumns: {
    status: [FilterOperator.EQ, FilterSuffix.NOT, FilterOperator.IN],
    classification: [FilterOperator.EQ, FilterOperator.IN],
    projectId: [FilterOperator.EQ, FilterOperator.IN],
    areaId: [FilterOperator.EQ, FilterOperator.IN],
    categoryId: [FilterOperator.EQ, FilterOperator.IN],
    subcategoryId: [FilterOperator.EQ, FilterOperator.IN],
    contractorId: [FilterOperator.EQ, FilterOperator.IN],
    observerId: [FilterOperator.EQ],
    organizationId: [FilterOperator.EQ, FilterOperator.IN],
  },
};
