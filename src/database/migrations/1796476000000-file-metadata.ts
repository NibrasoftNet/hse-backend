import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class FileMetadata1796476000000 implements MigrationInterface {
  name = 'FileMetadata1796476000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "file" ADD "findingId" uuid`);
    await queryRunner.query(`ALTER TABLE "file" ADD "purpose" character varying NOT NULL DEFAULT 'GENERAL'`);
    await queryRunner.query(`ALTER TABLE "file" ADD "checksum" character varying`);
    await queryRunner.query(`ALTER TABLE "file" ADD "visibility" character varying NOT NULL DEFAULT 'SHARED'`);
    await queryRunner.query(`ALTER TABLE "file" ADD "annotations" jsonb`);
    await queryRunner.query(`CREATE INDEX "file_finding_idx" ON "file" ("findingId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "file_finding_idx"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "annotations"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "visibility"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "checksum"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "purpose"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "findingId"`);
  }
}
