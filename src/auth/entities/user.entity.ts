import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AutoMap } from '@automapper/classes';

@Entity('user')
export class User {
  @PrimaryColumn('text')
  @AutoMap()
  id!: string;

  @Column('text', { name: 'name' })
  @AutoMap()
  name!: string;

  @Column('text', { name: 'email', unique: true })
  @AutoMap()
  email!: string;

  @Column('boolean', { name: 'emailVerified', default: false })
  @AutoMap()
  emailVerified!: boolean;

  @Column('text', { name: 'image', nullable: true })
  @AutoMap(() => String)
  image: string | null;

  @Column('boolean', { default: true })
  @AutoMap()
  active!: boolean;

  @Column('varchar', { name: 'departmentFunction', nullable: true })
  @AutoMap(() => String)
  departmentFunction: string | null;

  @Column('varchar', { name: 'areaOfResponsibility', nullable: true })
  @AutoMap(() => String)
  areaOfResponsibility: string | null;

  @Column('varchar', { name: 'certificationCompetency', nullable: true })
  @AutoMap(() => String)
  certificationCompetency: string | null;

  @Column('varchar', { name: 'shiftRoster', nullable: true })
  @AutoMap(() => String)
  shiftRoster: string | null;

  @Column('boolean', { name: 'poolIncluded', default: false })
  @AutoMap()
  poolIncluded!: boolean;

  @Column('boolean', { name: 'poolExcluded', default: false })
  @AutoMap()
  poolExcluded!: boolean;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  @AutoMap(() => Date)
  createdAt!: Date;

  @Column('timestamptz', {
    name: 'updatedAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  @AutoMap(() => Date)
  updatedAt!: Date;
}
