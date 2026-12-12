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
// would leave `FindingLifecycleEntity` uninitialised while this class is decorated.
import type { FindingLifecycleEntity } from './finding-lifecycle.entity.js';

@Entity('findings_lifecycle_attachments')
@Index('findings_lifecycle_attachments_lifecycle_idx', ['lifecycleId'])
@Index('findings_lifecycle_attachments_file_idx', ['fileId'])
export class FindingLifecycleAttachmentEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('uuid', { name: 'lifecycleId' })
  @AutoMap()
  lifecycleId: string;

  @ManyToOne(
    'finding_cycle',
    (lifecycle: FindingLifecycleAttachmentEntity) => lifecycle.lifecycle,
    {
      nullable: false,
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'lifecycleId', referencedColumnName: 'id' })
  lifecycle: FindingLifecycleEntity;

  @Column('uuid', { name: 'fileId' })
  @AutoMap()
  fileId: string;

  @ManyToOne(() => FileEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'fileId', referencedColumnName: 'id' })
  @AutoMap()
  file: FileEntity;

  @Column('varchar', { name: 'purpose', default: 'RESPONSE_EVIDENCE' })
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
