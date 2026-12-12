import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class ExtensionWorkflow1796479000000 implements MigrationInterface {
  name = 'ExtensionWorkflow1796479000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "finding_target_history" ADD "requestNumber" integer NOT NULL DEFAULT 1;
      ALTER TABLE "finding_target_history" ADD "status" character varying NOT NULL DEFAULT 'PENDING';
      ALTER TABLE "finding_target_history" ADD "decisionComment" text;
      ALTER TABLE "finding_target_history" ADD "decidedById" text;
      ALTER TABLE "finding_target_history" ADD "decidedAt" TIMESTAMP WITH TIME ZONE;
      ALTER TABLE "finding_target_history" ADD CONSTRAINT "FK_finding_target_history_decider" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP CONSTRAINT "FK_finding_target_history_decider"`);
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP COLUMN "decidedAt"`);
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP COLUMN "decidedById"`);
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP COLUMN "decisionComment"`);
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP COLUMN "status"`);
    await queryRunner.query(`ALTER TABLE "finding_target_history" DROP COLUMN "requestNumber"`);
  }
}
