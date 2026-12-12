import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import EntityHelper from '../../utils/entities/entity-helper.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
} from '../notification.enum.js';
import { NotificationRecipientEntity } from './notification-recipient.entity.js';

/**
 * Delivery history per recipient and channel. Attempts and the final,
 * provider-safe error let operators distinguish queued, retrying, sent,
 * failed and skipped work.
 */
@Entity({ name: 'notification_delivery' })
@Unique('notification_delivery_recipient_channel_idx', [
  'recipientId',
  'channel',
])
export class NotificationDeliveryEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('notification_delivery_recipient_idx')
  @Column({ type: 'uuid' })
  recipientId: string;

  @ManyToOne(() => NotificationRecipientEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ referencedColumnName: 'id' })
  recipient: NotificationRecipientEntity;

  @Index('notification_delivery_user_idx')
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'varchar', length: 16 })
  channel: NotificationChannel;

  @Column({ type: 'varchar', length: 16 })
  status: NotificationDeliveryStatus;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  sentAt: Date | null;

  @Column({ type: 'text', nullable: true })
  lastError: string | null;
}
