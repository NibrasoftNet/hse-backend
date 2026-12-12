import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import { FileEntity } from '@/files/entities/file.entity.js';
import { User } from '@/auth/entities/user.entity.js';
import EntityHelper from '../../utils/entities/entity-helper.js';
// Imported for the type only: the entity imports this one back, and a value import
// would leave `FindingEntity` uninitialised while this class is decorated.
import type { FindingEntity } from './finding.entity.js';

@Entity('findings_attachments')
@Index('findings_attachments_finding_idx', ['findingId'])
@Index('findings_attachments_file_idx', ['fileId'])
export class FindingAttachmentEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('uuid', { name: 'findingId' })
  @AutoMap()
  findingId: string;

  @ManyToOne('finding', (attachment: FindingAttachmentEntity) => attachment.finding, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'findingId', referencedColumnName: 'id' })
  finding: FindingEntity;

  @Column('uuid', { name: 'fileId' })
  @AutoMap()
  fileId: string;

  @ManyToOne(() => FileEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'fileId', referencedColumnName: 'id' })
  @AutoMap(() => FileEntity)
  file: FileEntity;

  @Column('varchar', { name: 'purpose', default: 'INITIAL_EVIDENCE' })
  @AutoMap(() => String)
  purpose: string;

  @Column('varchar', { name: 'checksum', nullable: true })
  @AutoMap(() => String)
  checksum: string | null;

  @Column('varchar', { name: 'visibility', default: 'SHARED' })
  @AutoMap(() => String)
  visibility: string;

  @Column('jsonb', { name: 'annotations', nullable: true })
  @AutoMap(() => Object)
  annotations: Record<string, unknown> | null;

  @Column('text', { name: 'uploadedById', nullable: true })
  @AutoMap(() => String)
  uploadedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploadedById', referencedColumnName: 'id' })
  uploadedBy: User | null;
}
