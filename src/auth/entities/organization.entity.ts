import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { AutoMap } from '@automapper/classes';

@Entity('organization')
export class Organization {
  @PrimaryColumn('text')
  @AutoMap()
  id!: string;

  @Column('text', { name: 'name' })
  @AutoMap()
  name!: string;

  @Index('organization_slug_idx')
  @Column('text', { name: 'slug', unique: true })
  @AutoMap()
  slug!: string;

  @Column('text', { name: 'logo', nullable: true })
  @AutoMap(() => String)
  logo: string | null;

  @Column('timestamptz', { name: 'createdAt' })
  @AutoMap(() => Date)
  createdAt!: Date;

  @Column('text', { name: 'metadata', nullable: true })
  @AutoMap(() => String)
  metadata: string | null;

  @Column('text', { name: 'type' })
  @AutoMap()
  type!: string;

  @Column('boolean', { default: true })
  @AutoMap()
  active!: boolean;
}
