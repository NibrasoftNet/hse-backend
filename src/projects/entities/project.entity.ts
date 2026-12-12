import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AutoMap } from '@automapper/classes';
import EntityHelper from '../../utils/entities/entity-helper.js';
import { Organization } from '../../auth/entities/organization.entity.js';

@Entity({ name: 'project' })
export class ProjectEntity extends EntityHelper {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar')
  @AutoMap()
  name: string;

  @Column('text', { nullable: true })
  @AutoMap(() => String)
  description: string | null;

  @Column('boolean', { default: true })
  @AutoMap()
  active: boolean;

  @Column('varchar', { nullable: true })
  @AutoMap(() => String)
  location: string | null;

  @Column('text', { name: 'clientId' })
  @AutoMap()
  clientId: string;

  @ManyToOne(() => Organization, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'clientId', referencedColumnName: 'id' })
  @AutoMap(() => Organization)
  client: Organization;

  @Column('text', { name: 'contractorId' })
  @AutoMap()
  contractorId: string;

  @ManyToOne(() => Organization, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'contractorId', referencedColumnName: 'id' })
  @AutoMap(() => Organization)
  contractor: Organization;
}
