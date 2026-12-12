import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Aligns the findings schema with the entities.
 *
 * The findings domain grew while the earlier migrations were written, so the
 * tables still carried the first draft of the columns:
 *
 * - `file` held the purpose, checksum, visibility and annotation columns of
 *   the attachments. The file table is the general record now and the
 *   purpose-specific attachment tables own those columns.
 * - The attachment tables were mapped onto `file` and are separate tables now.
 * - `finding_category` used camelCase timestamps while the entities use the
 *   shared `created_at` / `updated_at` / `deleted_at` columns.
 * - `pool_snapshot.eligibleUserIds` was a PostgreSQL array while the entity
 *   stores it as a comma separated list.
 * - The unique indexes of the notification tables became unique constraints,
 *   the same way the entities declare them.
 */
export class AlignFindingsSchema1796480000000 implements MigrationInterface {
  name = 'AlignFindingsSchema1796480000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // The purpose specific columns move to the attachment tables. The indexes
    // on the dropped columns go with them.
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "findingId"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "purpose"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "checksum"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "visibility"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "annotations"`);
    await queryRunner.query(`ALTER TABLE "file" DROP COLUMN "cycleId"`);

    // The timestamps of the category table follow the shared naming strategy.
    await queryRunner.query(
      `ALTER TABLE "finding_category" RENAME COLUMN "createdAt" TO "created_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" RENAME COLUMN "updatedAt" TO "updated_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );

    // The eligible users are stored as a comma separated list.
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "eligibleUserIds" TYPE text USING "eligibleUserIds"::text`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );

    // The lifecycle history gained the soft delete column and the transition
    // columns that the entity declares.
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ADD "action" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ADD "fromStatus" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ADD "toStatus" character varying`,
    );
    await queryRunner.query(`ALTER TABLE "finding_cycle" ADD "metadata" jsonb`);
    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );

    // A cycle that is not a contractor response has no corrective action.
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "correctiveAction" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "preventiveAction" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "completionTime" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "supervisorSignature" DROP NOT NULL`,
    );

    // The attachments of a finding and of a lifecycle step live in their own
    // tables now.
    await queryRunner.query(
      `CREATE TABLE "findings_attachments" ("created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "findingId" uuid NOT NULL, "fileId" uuid NOT NULL, "purpose" character varying NOT NULL DEFAULT 'INITIAL_EVIDENCE', "checksum" character varying, "visibility" character varying NOT NULL DEFAULT 'SHARED', "annotations" jsonb, "uploadedById" text, CONSTRAINT "PK_findings_attachments" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "findings_attachments_file_idx" ON "findings_attachments" ("fileId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "findings_attachments_finding_idx" ON "findings_attachments" ("findingId")`,
    );
    await queryRunner.query(
      `CREATE TABLE "findings_lifecycle_attachments" ("created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "lifecycleId" uuid NOT NULL, "fileId" uuid NOT NULL, "purpose" character varying NOT NULL DEFAULT 'RESPONSE_EVIDENCE', "checksum" character varying, "visibility" character varying NOT NULL DEFAULT 'SHARED', "annotations" jsonb, "uploadedById" text, CONSTRAINT "PK_findings_lifecycle_attachments" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "findings_lifecycle_attachments_file_idx" ON "findings_lifecycle_attachments" ("fileId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "findings_lifecycle_attachments_lifecycle_idx" ON "findings_lifecycle_attachments" ("lifecycleId")`,
    );

    // The category name is not unique any more, the slug is.
    await queryRunner.query(
      `ALTER TABLE "finding_category" DROP CONSTRAINT "UQ_finding_category_name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_master_value" DROP CONSTRAINT "UQ_finding_master_value"`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" DROP CONSTRAINT "UQ_area_parent_name"`,
    );

    // The record number of a finding is unique.
    await queryRunner.query(
      `DROP INDEX "public"."finding_record_number_idx"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "finding_record_number_idx" ON "finding" ("recordNumber")`,
    );

    // The categories are filtered by their type and their state.
    await queryRunner.query(
      `DROP INDEX "public"."finding_category_type_active_idx"`,
    );
    await queryRunner.query(
      `CREATE INDEX "finding_category_type_active_idx" ON "finding_category" ("active", "type")`,
    );

    // The unique indexes of the notification tables are unique constraints now.
    await queryRunner.query(
      `DROP INDEX "public"."device_token_token_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "device_token" ADD CONSTRAINT "device_token_token_idx" UNIQUE ("token")`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."notification_recipient_notification_user_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipient" ADD CONSTRAINT "notification_recipient_notification_user_idx" UNIQUE ("notification_id", "user_id")`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."notification_delivery_recipient_channel_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_delivery" ADD CONSTRAINT "notification_delivery_recipient_channel_idx" UNIQUE ("recipient_id", "channel")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_delivery" DROP CONSTRAINT "notification_delivery_recipient_channel_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_recipient" DROP CONSTRAINT "notification_recipient_notification_user_idx"`,
    );
    await queryRunner.query(
      `ALTER TABLE "device_token" DROP CONSTRAINT "device_token_token_idx"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "notification_delivery_recipient_channel_idx" ON "notification_delivery" USING btree ("recipient_id", "channel")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "notification_recipient_notification_user_idx" ON "notification_recipient" USING btree ("notification_id", "user_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "device_token_token_idx" ON "device_token" USING btree ("token")`,
    );

    await queryRunner.query(
      `DROP INDEX "public"."finding_category_type_active_idx"`,
    );
    await queryRunner.query(
      `CREATE INDEX "finding_category_type_active_idx" ON "finding_category" USING btree ("type", "active")`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."finding_record_number_idx"`,
    );
    await queryRunner.query(
      `CREATE INDEX "finding_record_number_idx" ON "finding" USING btree ("recordNumber")`,
    );

    await queryRunner.query(
      `ALTER TABLE "area" ADD CONSTRAINT "UQ_area_parent_name" UNIQUE ("name", "parentId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_master_value" ADD CONSTRAINT "UQ_finding_master_value" UNIQUE ("type", "value")`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" ADD CONSTRAINT "UQ_finding_category_name" UNIQUE ("name")`,
    );

    await queryRunner.query(
      `DROP INDEX "public"."findings_lifecycle_attachments_lifecycle_idx"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."findings_lifecycle_attachments_file_idx"`,
    );
    await queryRunner.query(`DROP TABLE "findings_lifecycle_attachments"`);
    await queryRunner.query(
      `DROP INDEX "public"."findings_attachments_finding_idx"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."findings_attachments_file_idx"`,
    );
    await queryRunner.query(`DROP TABLE "findings_attachments"`);

    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "supervisorSignature" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "completionTime" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "preventiveAction" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "correctiveAction" SET NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" DROP COLUMN "deleted_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" DROP COLUMN "deleted_at"`,
    );
    await queryRunner.query(`ALTER TABLE "finding_cycle" DROP COLUMN "metadata"`);
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" DROP COLUMN "toStatus"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" DROP COLUMN "fromStatus"`,
    );
    await queryRunner.query(`ALTER TABLE "finding_cycle" DROP COLUMN "action"`);
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" DROP COLUMN "deleted_at"`,
    );

    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "eligibleUserIds" TYPE text[] USING "eligibleUserIds"::text[]`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" DROP COLUMN "deleted_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" RENAME COLUMN "updated_at" TO "updatedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" RENAME COLUMN "created_at" TO "createdAt"`,
    );

    await queryRunner.query(`ALTER TABLE "file" ADD "cycleId" uuid`);
    await queryRunner.query(`ALTER TABLE "file" ADD "annotations" jsonb`);
    await queryRunner.query(
      `ALTER TABLE "file" ADD "visibility" character varying NOT NULL DEFAULT 'SHARED'`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD "checksum" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "file" ADD "purpose" character varying NOT NULL DEFAULT 'GENERAL'`,
    );
    await queryRunner.query(`ALTER TABLE "file" ADD "findingId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "file" ADD CONSTRAINT "FK_file_cycle" FOREIGN KEY ("cycleId") REFERENCES "finding_cycle"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE INDEX "file_cycle_idx" ON "file" ("cycleId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "file_finding_idx" ON "file" ("findingId")`,
    );
  }
}
