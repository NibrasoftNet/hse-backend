import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import { ProjectEntity } from '../../projects/entities/project.entity.js';

export const DEFAULT_AREA_PROJECT_ID =
  '076748b4-37f8-4296-8bc4-4024baf4f235';

/**
 * A site area.
 *
 * The areas form a tree: the site root has areas, an area has sub-areas, and a
 * sub-area may hold a third-level sub-sub-area. The relationship is stored
 * through the self-referencing `parentId` and the supported depth is three.
 */
@Entity('area')
@Index('area_parent_id_idx', ['parentId'])
@Index('area_project_id_idx', ['projectId'])
export class AreaEntity {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar')
  @AutoMap()
  name: string;

  @Column('uuid', {
    name: 'projectId',
    default: DEFAULT_AREA_PROJECT_ID,
  })
  @AutoMap()
  projectId: string = DEFAULT_AREA_PROJECT_ID;

  @ManyToOne(() => ProjectEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'projectId', referencedColumnName: 'id' })
  @AutoMap(() => ProjectEntity)
  project: ProjectEntity;

  @Column('uuid', { name: 'parentId', nullable: true })
  @AutoMap(() => String)
  parentId: string | null;

  @ManyToOne(() => AreaEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parentId', referencedColumnName: 'id' })
  @AutoMap(() => AreaEntity)
  parent: AreaEntity | null;

  /** The sub-areas of the area; a sub-area may have children of its own. */
  @OneToMany(() => AreaEntity, (area) => area.parent)
  children: AreaEntity[];

  @Column('boolean', { default: true })
  @AutoMap()
  active: boolean;

  @Column('int', { name: 'sortOrder', default: 0 })
  @AutoMap()
  sortOrder: number;

  @Column('decimal', { precision: 9, scale: 6, nullable: true })
  @AutoMap()
  latitude: number | null;

  @Column('decimal', { precision: 9, scale: 6, nullable: true })
  @AutoMap()
  longitude: number | null;
}
