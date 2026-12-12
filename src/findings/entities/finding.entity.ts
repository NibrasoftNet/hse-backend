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
import { User } from '../../auth/entities/user.entity.js';
import { Organization } from '../../auth/entities/organization.entity.js';
import { ProjectEntity } from '../../projects/entities/project.entity.js';
import { AreaEntity } from '../../admin/entities/area.entity.js';
import { FindingCategoryEntity } from '../../findings-categories/entities/finding-category.entity.js';
import { FindingAttachmentEntity } from './finding-attachment.entity.js';
import {
  FindingAssignmentMode,
  FindingClassification,
  FindingPotentialConsequence,
  FindingProjectPhase,
  FindingStatus,
} from '../findings.enum.js';
import EntityHelper from '../../utils/entities/entity-helper.js';

@Entity('finding')
@Index('finding_record_number_idx', ['recordNumber'], { unique: true })
@Index('finding_project_id_idx', ['projectId'])
@Index('finding_status_idx', ['status'])
@Index('finding_observer_id_idx', ['observerId'])
@Index('finding_super_approver_id_idx', ['superApproverId'])
export class FindingEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar', { name: 'recordNumber', unique: true })
  @AutoMap()
  recordNumber: string;

  @Column('uuid', { name: 'lineageParentId', nullable: true })
  @AutoMap(() => String)
  lineageParentId: string | null;

  @Column('int', { name: 'revisionNumber', default: 0 })
  @AutoMap()
  revisionNumber: number;

  @Column('text', { name: 'organizationId' })
  @AutoMap()
  organizationId: string;

  @ManyToOne(() => Organization, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'organizationId', referencedColumnName: 'id' })
  @AutoMap(() => Organization)
  organization: Organization;

  @Column('uuid', { name: 'projectId' })
  @AutoMap()
  projectId: string;

  @ManyToOne(() => ProjectEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'projectId', referencedColumnName: 'id' })
  @AutoMap(() => ProjectEntity)
  project: ProjectEntity;

  @Column('varchar', { default: FindingClassification.EXTERNAL })
  @AutoMap(() => String)
  classification: FindingClassification;

  @Column('varchar', {
    name: 'assignmentMode',
    default: FindingAssignmentMode.DIRECT_CONTRACTOR,
  })
  @AutoMap(() => String)
  assignmentMode: FindingAssignmentMode;

  @Column('varchar', { default: FindingStatus.DRAFT })
  @AutoMap(() => String)
  status: FindingStatus;

  @Column('timestamptz', { name: 'findingDateTime' })
  @AutoMap(() => Date)
  findingDateTime: Date;

  @Column('text', { name: 'observerId' })
  @AutoMap()
  observerId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'observerId', referencedColumnName: 'id' })
  @AutoMap(() => User)
  observer: User;

  @Column('uuid', { name: 'areaId' })
  @AutoMap()
  areaId: string;

  @ManyToOne(() => AreaEntity, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'areaId', referencedColumnName: 'id' })
  @AutoMap(() => AreaEntity)
  area: AreaEntity;

  @Column('varchar')
  @AutoMap()
  place: string;

  @Column('text', { name: 'contractorId', nullable: true })
  @AutoMap(() => String)
  contractorId: string | null;

  @ManyToOne(() => Organization, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'contractorId', referencedColumnName: 'id' })
  @AutoMap(() => Organization)
  contractor: Organization | null;

  @Column('boolean', { name: 'supervisorAvailable', nullable: true })
  @AutoMap(() => Boolean)
  supervisorAvailable: boolean | null;

  @Column('boolean', { name: 'safetyOfficerAvailable', nullable: true })
  @AutoMap(() => Boolean)
  safetyOfficerAvailable: boolean | null;

  @Column('boolean', { name: 'investigationRequired', default: false })
  @AutoMap()
  investigationRequired: boolean;

  @Column('timestamptz', { name: 'targetDateTime' })
  @AutoMap(() => Date)
  targetDateTime: Date;

  @Column('varchar', { name: 'findingType' })
  @AutoMap()
  findingType: string;

  @Column('uuid', { name: 'categoryId' })
  @AutoMap()
  categoryId: string;

  @ManyToOne(() => FindingCategoryEntity, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'categoryId', referencedColumnName: 'id' })
  @AutoMap(() => FindingCategoryEntity)
  category: FindingCategoryEntity;

  @Column('uuid', { name: 'subcategoryId', nullable: true })
  @AutoMap(() => String)
  subcategoryId: string | null;

  @ManyToOne(() => FindingCategoryEntity, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategoryId', referencedColumnName: 'id' })
  @AutoMap(() => FindingCategoryEntity)
  subcategory: FindingCategoryEntity | null;

  @Column('varchar', {
    name: 'potentialConsequence',
    default: FindingPotentialConsequence.NA,
  })
  @AutoMap(() => String)
  potentialConsequence: FindingPotentialConsequence;

  @Column('text', { name: 'consequenceExplanation', nullable: true })
  @AutoMap(() => String)
  consequenceExplanation: string | null;

  @Column('text')
  @AutoMap()
  activity: string;

  @Column('text')
  @AutoMap()
  description: string;

  @Column('text', { name: 'immediateRectification', nullable: true })
  @AutoMap(() => String)
  immediateRectification: string | null;

  @Column('varchar', {
    name: 'projectPhase',
    default: FindingProjectPhase.CONSTRUCTION,
  })
  @AutoMap(() => String)
  projectPhase: string;

  @Column('uuid', { name: 'environmentalCategoryId', nullable: true })
  @AutoMap(() => String)
  environmentalCategoryId: string | null;

  @ManyToOne(() => FindingCategoryEntity, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'environmentalCategoryId', referencedColumnName: 'id' })
  @AutoMap(() => FindingCategoryEntity)
  environmentalCategory: FindingCategoryEntity | null;

  @Column('timestamptz', { name: 'submittedAt', nullable: true })
  @AutoMap(() => Date)
  submittedAt: Date | null;

  @Column('timestamptz', { name: 'closedAt', nullable: true })
  @AutoMap(() => Date)
  closedAt: Date | null;

  /**
   * The Super Approver that was explicitly assigned the verification and
   * closure of this finding.
   *
   * The Initiator who raised the record keeps that responsibility by default.
   * The column stays empty until an approver hands it over on purpose.
   */
  @Column('text', { name: 'superApproverId', nullable: true })
  @AutoMap(() => String)
  superApproverId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'superApproverId', referencedColumnName: 'id' })
  @AutoMap(() => User)
  superApprover: User | null;

  @OneToMany(
    () => FindingAttachmentEntity,
    (attachment) => attachment.finding,
    {
      cascade: true,
    },
  )
  @AutoMap(() => [FindingAttachmentEntity])
  attachments: FindingAttachmentEntity[];
}
