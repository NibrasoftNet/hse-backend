import type { MigrationInterface, QueryRunner } from 'typeorm';

export class FileOwnership1796473000000 implements MigrationInterface {
  name = 'FileOwnership1796473000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "file" ADD "organizationId" text`);
    await queryRunner.query(`ALTER TABLE "file" ADD "uploadedById" text`);
    await queryRunner.query(
      `ALTER TABLE "file" ADD "originalName" character varying`,
    );
    await queryRunner.query(`ALTER TABLE "file" ADD "size" integer`);
    await queryRunner.query(
      `CREATE INDEX "file_organization_idx" ON "file" ("organizationId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "file_uploader_idx" ON "file" ("uploadedById")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "file_uploader_idx"`);
    await queryRunner.query(`DROP INDEX "file_organization_idx"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "size"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "originalName"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "uploadedById"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "organizationId"`);
  }
}
