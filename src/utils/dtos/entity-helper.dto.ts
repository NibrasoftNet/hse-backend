import { BaseEntity } from 'typeorm';
import { AutoMap } from '@automapper/classes';
import { ApiProperty } from '@nestjs/swagger';

export class EntityHelperDto extends BaseEntity {
  @AutoMap()
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @AutoMap()
  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}
