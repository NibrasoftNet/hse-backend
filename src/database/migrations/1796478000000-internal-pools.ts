import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class InternalPools1796478000000 implements MigrationInterface {
  name = 'InternalPools1796478000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "pool_snapshot" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "eligibleUserIds" text[] NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_pool_snapshot" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pool_snapshot_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      );
      CREATE INDEX "pool_snapshot_finding_id_idx" ON "pool_snapshot" ("findingId");
    `);

    await queryRunner.query(`
      CREATE TABLE "finding_claim_attempt" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "userId" text NOT NULL,
        "success" boolean NOT NULL DEFAULT false,
        "errorReason" text,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_finding_claim_attempt" PRIMARY KEY ("id"),
        CONSTRAINT "FK_finding_claim_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_claim_user" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
      CREATE INDEX "finding_claim_finding_id_idx" ON "finding_claim_attempt" ("findingId");
      CREATE INDEX "finding_claim_user_id_idx" ON "finding_claim_attempt" ("userId");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "finding_claim_user_id_idx"`);
    await queryRunner.query(`DROP INDEX "finding_claim_finding_id_idx"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding_claim_attempt"`);
    await queryRunner.query(`DROP INDEX "pool_snapshot_finding_id_idx"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "pool_snapshot"`);
  }
}
