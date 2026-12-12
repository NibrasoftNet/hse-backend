import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { FindingEntity } from '../../findings/entities/finding.entity.js';

@Entity('pool_snapshot')
@Index('pool_snapshot_finding_id_idx', ['findingId'])
export class PoolSnapshotEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'findingId' })
  findingId: string;

  @ManyToOne(() => FindingEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  finding: FindingEntity;

  @Column('simple-array', { name: 'eligibleUserIds' })
  eligibleUserIds: string[];
}
