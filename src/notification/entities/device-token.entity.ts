import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import EntityHelper from '../../utils/entities/entity-helper.js';

/**
 * Browser or mobile push registration for one user. Tokens are global to the
 * provider, so the unique constraint prevents another account claiming the
 * same registration token.
 */
@Entity({ name: 'device_token' })
@Unique('device_token_token_idx', ['token'])
export class DeviceTokenEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('device_token_user_idx')
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'text' })
  token: string;

  @Column({ type: 'varchar', length: 32, default: 'WEB' })
  platform: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  lastSeenAt: Date | null;
}
