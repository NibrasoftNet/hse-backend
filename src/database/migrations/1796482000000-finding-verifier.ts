import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Adds the explicitly assigned verifier of a finding.
 *
 * The closure of an external finding belongs to the Initiator who raised it.
 * A Super-Approver can take that responsibility over, but only after the
 * assignment was recorded, so the authority is never implicit.
 */
export class FindingVerifier1796482000000 implements MigrationInterface {
  name = 'FindingVerifier1796482000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "finding" ADD "verifierId" text;
      ALTER TABLE "finding" ADD CONSTRAINT "FK_finding_verifier" FOREIGN KEY ("verifierId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;
      CREATE INDEX "finding_verifier_id_idx" ON "finding" ("verifierId");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "finding_verifier_id_idx"`);
    await queryRunner.query(
      `ALTER TABLE "finding" DROP CONSTRAINT "FK_finding_verifier"`,
    );
    await queryRunner.query(`ALTER TABLE "finding" DROP COLUMN "verifierId"`);
  }
}
