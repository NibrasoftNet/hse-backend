import { CreateDateColumn, DeleteDateColumn, UpdateDateColumn } from 'typeorm';
import { AutoMap } from '@automapper/classes';

export default abstract class EntityHelper {
  @CreateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  @AutoMap(() => Date)
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  @AutoMap(() => Date)
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  @AutoMap(() => Date)
  deletedAt: Date | null;
}
