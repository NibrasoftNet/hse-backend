import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Allow } from 'class-validator';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { AutoMap } from '@automapper/classes';

@Entity({ name: 'file' })
export class FileEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  /**
   * Key of the object on the storage disk.
   *
   * The key never leaves the server: downloads are handed out as short-lived signed
   * URLs instead.
   */
  @AutoMap()
  @Allow()
  @Column('varchar')
  path: string;

  /** Content type detected from the bytes of the file, not the one the client claimed. */
  @AutoMap()
  @Column('varchar')
  mimeType: string;

  @Index('file_organization_idx')
  @Column('text', { name: 'organizationId', nullable: true })
  organizationId: string | null;

  @Index('file_uploader_idx')
  @Column('text', { name: 'uploadedById', nullable: true })
  uploadedById: string | null;

  @AutoMap(() => String)
  @Column('varchar', { name: 'originalName', nullable: true })
  originalName: string | null;

  @AutoMap(() => Number)
  @Column('int', { name: 'size', nullable: true })
  size: number | null;
}
