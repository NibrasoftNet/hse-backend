import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OrganizationActive1796488000000 implements MigrationInterface {
  name = 'OrganizationActive1796488000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "organization" ADD COLUMN "active" boolean NOT NULL DEFAULT true`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "organization" DROP COLUMN "active"`,
    );
  }
}
