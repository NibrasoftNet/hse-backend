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
import EntityHelper from '../../utils/entities/entity-helper.js';
import { FindingEntity } from '../../findings/entities/finding.entity.js';
import { FindingStatus } from '../../findings/findings.enum.js';
import { User } from '../../auth/entities/user.entity.js';
import { FindingLifecycleAttachmentEntity } from './finding-lifecycle-attachment.entity.js';

@Entity('finding_cycle')
@Index('finding_cycle_finding_id_idx', ['findingId'])
export class FindingLifecycleEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('uuid', { name: 'findingId' })
  @AutoMap()
  findingId: string;

  @ManyToOne(() => FindingEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  @AutoMap(() => FindingEntity)
  finding: FindingEntity;

  @Column('integer', { name: 'cycleNumber', default: 1 })
  @AutoMap()
  cycleNumber: number;

  @Column({
    type: 'varchar',
    default: FindingStatus.SUBMITTED,
  })
  @AutoMap(() => String)
  status: FindingStatus;

  @Column('varchar', { nullable: true })
  @AutoMap(() => String)
  action: string | null;

  @Column({
    type: 'varchar',
    name: 'fromStatus',
    nullable: true,
  })
  @AutoMap(() => String)
  fromStatus: FindingStatus | null;

  @Column({
    type: 'varchar',
    name: 'toStatus',
    nullable: true,
  })
  @AutoMap(() => String)
  toStatus: FindingStatus | null;

  @Column('text', { name: 'correctiveAction', nullable: true })
  @AutoMap(() => String)
  correctiveAction: string | null;

  @Column('text', { name: 'preventiveAction', nullable: true })
  @AutoMap(() => String)
  preventiveAction: string | null;

  @Column('timestamptz', { name: 'completionTime', nullable: true })
  @AutoMap(() => Date)
  completionTime: Date | null;

  @Column('varchar', { name: 'supervisorSignature', nullable: true })
  @AutoMap(() => String)
  supervisorSignature: string | null;

  @Column('uuid', { name: 'investigationReportFileId', nullable: true })
  @AutoMap(() => String)
  investigationReportFileId: string | null;

  @Column('text', { name: 'createdById' })
  @AutoMap()
  createdById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createdById', referencedColumnName: 'id' })
  @AutoMap(() => User)
  createdBy: User;

  @Column('text', { nullable: true })
  @AutoMap(() => String)
  comment: string | null;

  @Column('jsonb', { nullable: true })
  @AutoMap(() => Object)
  metadata: Record<string, unknown> | null;

  @OneToMany(() => FindingLifecycleAttachmentEntity, (attachment) => attachment.lifecycle, {
    cascade: true,
  })
  @AutoMap(() => [FindingLifecycleAttachmentEntity])
  attachments: FindingLifecycleAttachmentEntity[];
}
