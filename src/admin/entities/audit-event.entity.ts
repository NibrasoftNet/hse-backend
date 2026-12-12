import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('audit_event')
@Index('audit_resource_idx', ['resourceType', 'resourceId'])
export class AuditEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('audit_actor_idx')
  @Column('text', { name: 'actorUserId', nullable: true })
  actorUserId: string | null;

  @Column('varchar')
  action: string;

  @Column('varchar', { name: 'resourceType' })
  resourceType: string;

  @Column('text', { name: 'resourceId', nullable: true })
  resourceId: string | null;

  @Column('varchar', { nullable: true })
  endpoint: string | null;

  @Column('jsonb', { default: {} })
  payload: Record<string, unknown>;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;
}
