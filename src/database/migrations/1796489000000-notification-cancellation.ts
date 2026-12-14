import type { MigrationInterface, QueryRunner } from 'typeorm';

export class NotificationCancellation1796489000000 implements MigrationInterface {
  name = 'NotificationCancellation1796489000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification" ADD COLUMN "cancelled_at" timestamptz`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification" DROP COLUMN "cancelled_at"`,
    );
  }
}
