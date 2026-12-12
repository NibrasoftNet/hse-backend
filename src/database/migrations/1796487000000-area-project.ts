import type { MigrationInterface, QueryRunner } from 'typeorm';

const DEFAULT_PROJECT_ID = '076748b4-37f8-4296-8bc4-4024baf4f235';

export class AreaProject1796487000000 implements MigrationInterface {
  name = 'AreaProject1796487000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "area" ADD COLUMN "projectId" uuid NOT NULL DEFAULT '${DEFAULT_PROJECT_ID}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" ADD CONSTRAINT "FK_area_project" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE INDEX "area_project_id_idx" ON "area" ("projectId")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "area_project_id_idx"`);
    await queryRunner.query(
      `ALTER TABLE "area" DROP CONSTRAINT "FK_area_project"`,
    );
    await queryRunner.query(`ALTER TABLE "area" DROP COLUMN "projectId"`);
  }
}
