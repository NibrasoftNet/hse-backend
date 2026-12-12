import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Renames the explicitly assigned verifier of a finding to its Super Approver.
 *
 * The person that takes the verification and closure over from the Initiator
 * is called the Super Approver of the record, so the column, the constraint,
 * and the index carry that name. The data is kept when the column is renamed.
 */
export class FindingSuperApprover1796483000000 implements MigrationInterface {
  name = 'FindingSuperApprover1796483000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "finding" RENAME COLUMN "verifierId" TO "superApproverId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" RENAME CONSTRAINT "FK_finding_verifier" TO "FK_finding_super_approver"`,
    );
    await queryRunner.query(
      `ALTER INDEX "finding_verifier_id_idx" RENAME TO "finding_super_approver_id_idx"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER INDEX "finding_super_approver_id_idx" RENAME TO "finding_verifier_id_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" RENAME CONSTRAINT "FK_finding_super_approver" TO "FK_finding_verifier"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" RENAME COLUMN "superApproverId" TO "verifierId"`,
    );
  }
}
