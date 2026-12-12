import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Indexes the parent of an area.
 *
 * The areas form a tree through the self-referencing `parentId`, so the
 * sub-areas of an area are read by their parent. Without the index every
 * level of the tree scans the whole table.
 */
export class AreaParentIndex1796484000000 implements MigrationInterface {
  name = 'AreaParentIndex1796484000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "area_parent_id_idx" ON "area" ("parentId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "area_parent_id_idx"`);
  }
}
