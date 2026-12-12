import { type MigrationInterface, type QueryRunner } from 'typeorm';

/** Repairs installations that already ran the earlier Rev01 root migration. */
export class RestoreQatarenergyAreaHierarchy1796486000000 implements MigrationInterface {
  name = 'RestoreQatarenergyAreaHierarchy1796486000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "area" child SET "parentId" = parent."id" FROM "area" parent WHERE btrim(parent."name") = 'QatarEnergy Urea Site' AND parent."parentId" IS NULL AND btrim(child."name") IN ('MIC Area','QAFCO 1','QAFCO 2','QAFCO 3','QAFCO 4','QAFCO 5','QAFCO 6','QAFCO 7')`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "area" SET "parentId" = NULL WHERE btrim("name") IN ('MIC Area','QAFCO 1','QAFCO 2','QAFCO 3','QAFCO 4','QAFCO 5','QAFCO 6','QAFCO 7')`,
    );
  }
}
