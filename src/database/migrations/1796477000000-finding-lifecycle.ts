import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class FindingLifecycle1796477000000 implements MigrationInterface {
  name = 'FindingLifecycle1796477000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "finding_cycle" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "cycleNumber" integer NOT NULL DEFAULT 1,
        "status" character varying NOT NULL DEFAULT 'SUBMITTED',
        "correctiveAction" text NOT NULL,
        "preventiveAction" text NOT NULL,
        "completionTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "supervisorSignature" character varying NOT NULL,
        "investigationReportFileId" uuid,
        "createdById" text NOT NULL,
        "comment" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_finding_cycle" PRIMARY KEY ("id"),
        CONSTRAINT "FK_finding_cycle_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_cycle_creator" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "finding_cycle_finding_id_idx" ON "finding_cycle" ("findingId");
    `);

    await queryRunner.query(`
      ALTER TABLE "file" ADD "cycleId" uuid;
      ALTER TABLE "file" ADD CONSTRAINT "FK_file_cycle" FOREIGN KEY ("cycleId") REFERENCES "finding_cycle"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
      CREATE INDEX "file_cycle_idx" ON "file" ("cycleId");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "file_cycle_idx"`);
    await queryRunner.query(`ALTER TABLE "file" DROP CONSTRAINT "FK_file_cycle"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "cycleId"`);
    await queryRunner.query(`DROP INDEX "finding_cycle_finding_id_idx"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding_cycle"`);
  }
}
