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

@Entity('invitation')
export class Invitation {
  @PrimaryColumn('text')
  id!: string;

  @Index('invitation_organizationId_idx')
  @Column('text', { name: 'organizationId' })
  organizationId!: string;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  organization!: Organization;

  @Index('invitation_email_idx')
  @Column('text', { name: 'email', unique: true })
  email!: string;

  @Column('text', { name: 'role', nullable: true })
  role: string | null;

  @Column('text', { name: 'status', default: 'pending' })
  status!: string;

  @Column('timestamptz', { name: 'expiresAt' })
  expiresAt!: Date;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt!: Date;

  @Column('text', { name: 'inviterId' })
  inviterId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'inviterId', referencedColumnName: 'id' })
  inviter!: User;
}
