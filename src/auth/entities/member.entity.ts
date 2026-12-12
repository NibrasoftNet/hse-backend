import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Organization } from './organization.entity.js';
import { User } from './user.entity.js';

@Entity('member')
export class Member {
  @PrimaryColumn('text')
  id!: string;

  @Index('member_organizationId_idx')
  @Column('text', { name: 'organizationId' })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  organization!: Organization;

  @Index('member_userId_idx')
  @Column('text', { name: 'userId' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  user!: User;

  @Column('text', { name: 'role', default: 'member' })
  role!: string;

  @Column('timestamptz', { name: 'createdAt' })
  createdAt!: Date;
}
