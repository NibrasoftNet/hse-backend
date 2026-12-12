import type { Constructor, Mapper } from '@automapper/core';
import type { Paginated } from 'nestjs-paginate';
import { ApiProperty } from '@nestjs/swagger';

export class PaginatedDto<TEntity extends object, TDto extends object> {
  @ApiProperty({ type: Object, isArray: true, description: 'Rows for the requested page.' })
  data: TDto[];

  @ApiProperty({ type: Object, description: 'Page number, page size, and total row counts.' })
  meta: Paginated<TEntity>['meta'];

  @ApiProperty({ type: Object, description: 'Links for navigating between pages.' })
  links: Paginated<TEntity>['links'];

  constructor(
    mapper: Mapper,
    paginated: Paginated<TEntity>,
    entity: Constructor<TEntity>,
    dto: Constructor<TDto>,
  ) {
    this.meta = paginated.meta;
    this.links = paginated.links;
    this.data = mapper.mapArray(paginated.data, entity, dto);
  }
}
