import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitiatorRole1796465000000 implements MigrationInterface {
  name = 'InitiatorRole1796465000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "member" SET "role" = REPLACE("role", 'ISSUER', 'INITIATOR') WHERE "role" LIKE '%ISSUER%'`,
    );
    await queryRunner.query(
      `UPDATE "project_invitation" SET "role" = REPLACE("role", 'ISSUER', 'INITIATOR') WHERE "role" LIKE '%ISSUER%'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "member" SET "role" = REPLACE("role", 'INITIATOR', 'ISSUER') WHERE "role" LIKE '%INITIATOR%'`,
    );
    await queryRunner.query(
      `UPDATE "project_invitation" SET "role" = REPLACE("role", 'INITIATOR', 'ISSUER') WHERE "role" LIKE '%INITIATOR%'`,
    );
  }
}
