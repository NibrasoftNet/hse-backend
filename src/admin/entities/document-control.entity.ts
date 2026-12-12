import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('document_control')
export class DocumentControlEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('varchar', { unique: true })
  code: string;

  @Column('varchar', { name: 'revisionNumber' })
  revisionNumber: string;

  @Column('date', { name: 'revisionDate' })
  revisionDate: Date;

  @Column('varchar', { name: 'preparedBy' })
  preparedBy: string;

  @Column('varchar', { name: 'verifiedBy' })
  verifiedBy: string;

  @Column('varchar', { name: 'approvedBy' })
  approvedBy: string;

  @Column('timestamptz', {
    name: 'createdAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column('timestamptz', {
    name: 'updatedAt',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;
}
