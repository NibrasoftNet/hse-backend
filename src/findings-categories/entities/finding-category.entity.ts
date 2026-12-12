import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import EntityHelper from '@/utils/entities/entity-helper.js';

export enum FindingCategoryType {
  HAZARD = 'hazard',
  ENVIRONMENTAL = 'environmental',
}

@Entity('finding_category')
@Index('finding_category_type_active_idx', ['active', 'type'])
export class FindingCategoryEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar')
  @AutoMap()
  name: string;

  @Column('varchar', { unique: true })
  @AutoMap()
  slug: string;

  @Column('varchar')
  @AutoMap(() => String)
  type: FindingCategoryType;

  @Index('finding_category_parent_idx')
  @Column('uuid', { name: 'parentId', nullable: true })
  @AutoMap(() => String)
  parentId: string | null;

  @ManyToOne(() => FindingCategoryEntity, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'parentId', referencedColumnName: 'id' })
  @AutoMap(() => FindingCategoryEntity)
  parent: FindingCategoryEntity | null;

  @Column('boolean', { default: true })
  @AutoMap()
  active: boolean;

  @Column('int', { name: 'sortOrder', default: 0 })
  @AutoMap()
  sortOrder: number;
}
