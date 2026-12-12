import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Notifications1796474000000 implements MigrationInterface {
  name = 'Notifications1796474000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "notification" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "type" character varying(64) NOT NULL,
        "dedupe_key" character varying(200),
        "organization_id" text,
        "finding_id" text,
        "title" character varying(160) NOT NULL,
        "body" text NOT NULL,
        "deep_link" text,
        "payload" jsonb,
        "scheduled_for" timestamptz,
        "dispatched_at" timestamptz,
        "created_by" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "notification_dedupe_key_idx" ON "notification" ("dedupe_key") WHERE "dedupe_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_organization_idx" ON "notification" ("organization_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_finding_idx" ON "notification" ("finding_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_scheduled_for_idx" ON "notification" ("scheduled_for")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notification_recipient" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "notification_id" uuid NOT NULL REFERENCES "notification"("id") ON DELETE CASCADE,
        "user_id" text NOT NULL,
        "is_read" boolean NOT NULL DEFAULT false,
        "read_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "notification_recipient_notification_user_idx" ON "notification_recipient" ("notification_id", "user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_recipient_notification_idx" ON "notification_recipient" ("notification_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_recipient_user_idx" ON "notification_recipient" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "notification_delivery" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "recipient_id" uuid NOT NULL REFERENCES "notification_recipient"("id") ON DELETE CASCADE,
        "user_id" text NOT NULL,
        "channel" character varying(16) NOT NULL,
        "status" character varying(16) NOT NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "sent_at" timestamptz,
        "last_error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "notification_delivery_recipient_channel_idx" ON "notification_delivery" ("recipient_id", "channel")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_delivery_recipient_idx" ON "notification_delivery" ("recipient_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "notification_delivery_user_idx" ON "notification_delivery" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "device_token" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" text NOT NULL,
        "token" text NOT NULL,
        "platform" character varying(32) NOT NULL DEFAULT 'WEB',
        "active" boolean NOT NULL DEFAULT true,
        "last_seen_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "device_token_token_idx" ON "device_token" ("token")`,
    );
    await queryRunner.query(
      `CREATE INDEX "device_token_user_idx" ON "device_token" ("user_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "device_token"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_delivery"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_recipient"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification"`);
  }
}
