import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { NotificationEventType } from '../notification.enum.js';

/**
 * A logical notification event. One event fans out to many recipient rows,
 * and each recipient row fans out to channel delivery rows.
 */
@Entity({ name: 'notification' })
export class NotificationEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  type: NotificationEventType;

  /**
   * Idempotency key for the logical event. Unique when present, so repeated
   * workflow transitions or scheduler recovery cannot create duplicates.
   */
  @Index('notification_dedupe_key_idx', { unique: true })
  @Column({ type: 'varchar', length: 200, nullable: true })
  dedupeKey: string | null;

  @Index('notification_organization_idx')
  @Column({ type: 'text', nullable: true })
  organizationId: string | null;

  @Index('notification_finding_idx')
  @Column({ type: 'text', nullable: true })
  findingId: string | null;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'text', nullable: true })
  deepLink: string | null;

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, unknown> | null;

  @Index('notification_scheduled_for_idx')
  @Column({ type: 'timestamptz', nullable: true })
  scheduledFor: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  dispatchedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  createdBy: string | null;
}
