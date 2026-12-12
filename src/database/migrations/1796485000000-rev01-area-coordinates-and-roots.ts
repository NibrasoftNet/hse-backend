import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class Rev01AreaCoordinatesAndRoots1796485000000 implements MigrationInterface {
  name = 'Rev01AreaCoordinatesAndRoots1796485000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "area" ADD COLUMN "latitude" numeric(9,6)`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" ADD COLUMN "longitude" numeric(9,6)`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" ADD CONSTRAINT "area_latitude_range_check" CHECK ("latitude" IS NULL OR "latitude" BETWEEN -90 AND 90)`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" ADD CONSTRAINT "area_longitude_range_check" CHECK ("longitude" IS NULL OR "longitude" BETWEEN -180 AND 180)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "area_sibling_name_ci_uq" ON "area" (COALESCE("parentId", '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim("name")))`,
    );
    await queryRunner.query(
      `UPDATE "area" child SET "parentId" = parent."id" FROM "area" parent WHERE btrim(parent."name") = 'QatarEnergy Urea Site' AND parent."parentId" IS NULL AND btrim(child."name") IN ('MIC Area','QAFCO 1','QAFCO 2','QAFCO 3','QAFCO 4','QAFCO 5','QAFCO 6','QAFCO 7')`,
    );
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "area" SET "parentId" = NULL WHERE btrim("name") IN ('MIC Area','QAFCO 1','QAFCO 2','QAFCO 3','QAFCO 4','QAFCO 5','QAFCO 6','QAFCO 7')`,
    );
    await queryRunner.query(`DROP INDEX "area_sibling_name_ci_uq"`);
    await queryRunner.query(
      `ALTER TABLE "area" DROP CONSTRAINT "area_longitude_range_check"`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" DROP CONSTRAINT "area_latitude_range_check"`,
    );
    await queryRunner.query(`ALTER TABLE "area" DROP COLUMN "longitude"`);
    await queryRunner.query(`ALTER TABLE "area" DROP COLUMN "latitude"`);
  }
}
