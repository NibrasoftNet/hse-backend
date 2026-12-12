import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import { Organization } from '@/auth/entities/organization.entity.js';
import { User } from '@/auth/entities/user.entity.js';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { ProjectInvitationStatus } from '@/invitations/invitation.enum.js';

@Entity({ name: 'project_invitation' })
export class ProjectInvitationEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar', { unique: true })
  @AutoMap()
  token: string;

  @Column('varchar')
  @AutoMap()
  email: string;

  @Column('text', { name: 'organizationId' })
  @AutoMap()
  organizationId: string;

  @ManyToOne(() => Organization, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  @AutoMap(() => Organization)
  organization: Organization;

  /** The organization role the invitee receives when accepting. */
  @Column('varchar')
  @AutoMap()
  role: string;

  /** Projects the invitee is assigned to when accepting. */
  @Column('simple-array', { name: 'projectIds' })
  @AutoMap(() => String)
  projectIds: string[];

  @Column('varchar', { default: ProjectInvitationStatus.PENDING })
  @AutoMap(() => String)
  status: ProjectInvitationStatus;

  @Column('timestamptz', { name: 'expiresAt' })
  @AutoMap(() => Date)
  expiresAt: Date;

  @Column('text', { name: 'invitedById' })
  @AutoMap()
  invitedById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invitedById', referencedColumnName: 'id' })
  @AutoMap(() => User)
  invitedBy: User;

  @Column('timestamptz', { name: 'acceptedAt', nullable: true })
  @AutoMap(() => Date)
  acceptedAt: Date | null;
}
