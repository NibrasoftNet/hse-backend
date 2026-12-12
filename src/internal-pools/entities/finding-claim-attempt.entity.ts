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
import { User } from '../../auth/entities/user.entity.js';

@Entity('finding_claim_attempt')
@Index('finding_claim_finding_id_idx', ['findingId'])
@Index('finding_claim_user_id_idx', ['userId'])
export class FindingClaimAttemptEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'findingId' })
  findingId: string;

  @ManyToOne(() => FindingEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  finding: FindingEntity;

  @Column('text', { name: 'userId' })
  userId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  user: User;

  @Column('boolean', { default: false })
  success: boolean;

  @Column('text', { name: 'errorReason', nullable: true })
  errorReason: string | null;
}
