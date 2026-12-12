import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import { FindingEntity } from './finding.entity.js';
import { User } from '../../auth/entities/user.entity.js';

export enum ExtensionRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('finding_target_history')
@Index('finding_target_history_finding_id_idx', ['findingId'])
export class FindingTargetHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('uuid', { name: 'findingId' })
  @AutoMap()
  findingId: string;

  @ManyToOne(() => FindingEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  finding: FindingEntity;

  @Column('integer', { name: 'requestNumber', default: 1 })
  @AutoMap()
  requestNumber: number;

  @Column('varchar', { default: ExtensionRequestStatus.PENDING })
  @AutoMap(() => String)
  status: ExtensionRequestStatus;

  @Column('timestamptz', { name: 'oldTargetDateTime' })
  @AutoMap(() => Date)
  oldTargetDateTime: Date;

  @Column('timestamptz', { name: 'newTargetDateTime' })
  @AutoMap(() => Date)
  newTargetDateTime: Date;

  @Column('text')
  @AutoMap()
  reason: string;

  @Column('text', { name: 'decisionComment', nullable: true })
  @AutoMap(() => String)
  decisionComment: string | null;

  @Column('text', { name: 'requestedById' })
  @AutoMap()
  requestedById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'requestedById', referencedColumnName: 'id' })
  @AutoMap(() => User)
  requestedBy: User;

  @Column('text', { name: 'decidedById', nullable: true })
  @AutoMap(() => String)
  decidedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'decidedById', referencedColumnName: 'id' })
  @AutoMap(() => User)
  decidedBy: User | null;

  @Column('timestamptz', { name: 'decidedAt', nullable: true })
  @AutoMap(() => Date)
  decidedAt: Date | null;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  @AutoMap(() => Date)
  createdAt: Date;
}
