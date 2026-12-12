import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { AutoMap } from '@automapper/classes';

export enum FindingMasterValueType {
  FINDING_TYPE = 'finding_type',
  CONSEQUENCE = 'consequence',
  PROJECT_PHASE = 'project_phase',
}

@Entity('finding_master_value')
export class FindingMasterValueEntity {
  @PrimaryGeneratedColumn('uuid')
  @AutoMap()
  id: string;

  @Column('varchar')
  @AutoMap(() => String)
  type: FindingMasterValueType;

  @Column('varchar')
  @AutoMap()
  value: string;

  @Column('int', { name: 'sortOrder', default: 0 })
  @AutoMap()
  sortOrder: number;

  @Column('boolean', { default: true })
  @AutoMap()
  active: boolean;
}
