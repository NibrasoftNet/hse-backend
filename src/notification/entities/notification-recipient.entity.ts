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
import { NotificationEntity } from './notification.entity.js';

/**
 * The per-user Notification Center row. Read state lives here so a user's
 * action never changes the originating finding or another recipient's state.
 */
@Entity({ name: 'notification_recipient' })
@Unique('notification_recipient_notification_user_idx', [
  'notificationId',
  'userId',
])
export class NotificationRecipientEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('notification_recipient_notification_idx')
  @Column({ type: 'uuid' })
  notificationId: string;

  @ManyToOne(() => NotificationEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ referencedColumnName: 'id' })
  notification: NotificationEntity;

  @Index('notification_recipient_user_idx')
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'boolean', default: false })
  isRead: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;
}
