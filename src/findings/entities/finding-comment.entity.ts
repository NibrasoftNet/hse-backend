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

@Entity('finding_comment')
@Index('finding_comment_finding_id_idx', ['findingId'])
export class FindingCommentEntity {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('uuid', { name: 'findingId' })
  @AutoMap()
  findingId: string;

  @ManyToOne(() => FindingEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  finding: FindingEntity;

  @Column('text', { name: 'authorId' })
  @AutoMap()
  authorId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'authorId', referencedColumnName: 'id' })
  @AutoMap(() => User)
  author: User;

  @Column('text')
  @AutoMap()
  comment: string;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  @AutoMap(() => Date)
  createdAt: Date;
}
