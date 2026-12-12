import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity.js';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { ProjectEntity } from './project.entity.js';

/**
 * Many-to-many membership between users and projects. A user can belong to
 * any number of projects, and a project can have any number of users.
 */
@Entity({ name: 'project_member' })
@Unique(['projectId', 'userId'])
export class ProjectMemberEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid', { name: 'projectId' })
  projectId: string;

  @ManyToOne(() => ProjectEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId', referencedColumnName: 'id' })
  project: ProjectEntity;

  @Column('text', { name: 'userId' })
  userId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId', referencedColumnName: 'id' })
  user: User;
}
