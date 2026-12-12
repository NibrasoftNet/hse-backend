import { ApiProperty } from '@nestjs/swagger';
import { FindingDto } from './finding.dto.js';

/** The pagination counters of a list of findings. */
export class FindingListMetaDto {
  @ApiProperty({ example: 120 })
  totalItems: number;

  @ApiProperty({ example: 1 })
  currentPage: number;

  @ApiProperty({ example: 12 })
  totalPages: number;

  @ApiProperty({ example: 10 })
  itemsPerPage: number;

  @ApiProperty({ example: 10 })
  count: number;
}

/** The links that walk through the pages of a list of findings. */
export class FindingListLinksDto {
  @ApiProperty({ example: '/api/v1/findings?page=1' })
  first?: string;

  @ApiProperty({ example: '/api/v1/findings?page=1' })
  previous?: string;

  @ApiProperty({ example: '/api/v1/findings?page=2' })
  next?: string;

  @ApiProperty({ example: '/api/v1/findings?page=12' })
  last?: string;
}

/**
 * The register of findings.
 *
 * The endpoint answers with the envelope of `nest-paginate`, so the contract
 * describes the rows, the counters, and the links together.
 */
export class PaginatedFindingDto {
  @ApiProperty({ type: [FindingDto] })
  data: FindingDto[];

  @ApiProperty({ type: FindingListMetaDto })
  meta: FindingListMetaDto;

  @ApiProperty({ type: FindingListLinksDto })
  links: FindingListLinksDto;
}
