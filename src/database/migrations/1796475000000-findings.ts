import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class Findings1796475000000 implements MigrationInterface {
  name = 'Findings1796475000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "finding" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "recordNumber" character varying NOT NULL,
        "lineageParentId" uuid,
        "revisionNumber" integer NOT NULL DEFAULT 0,
        "organizationId" text NOT NULL,
        "projectId" uuid NOT NULL,
        "classification" character varying NOT NULL DEFAULT 'EXTERNAL',
        "assignmentMode" character varying NOT NULL DEFAULT 'DIRECT_CONTRACTOR',
        "status" character varying NOT NULL DEFAULT 'DRAFT',
        "findingDateTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "observerId" text NOT NULL,
        "areaId" uuid NOT NULL,
        "place" character varying NOT NULL,
        "contractorId" text,
        "supervisorAvailable" boolean,
        "safetyOfficerAvailable" boolean,
        "investigationRequired" boolean NOT NULL DEFAULT false,
        "targetDateTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "findingType" character varying NOT NULL,
        "categoryId" uuid NOT NULL,
        "subcategoryId" uuid,
        "potentialConsequence" character varying NOT NULL DEFAULT 'N/A',
        "consequenceExplanation" text,
        "activity" text NOT NULL,
        "description" text NOT NULL,
        "immediateRectification" text,
        "projectPhase" character varying NOT NULL DEFAULT 'Construction',
        "environmentalCategoryId" uuid,
        "submittedAt" TIMESTAMP WITH TIME ZONE,
        "closedAt" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_finding" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_finding_record_number" UNIQUE ("recordNumber"),
        CONSTRAINT "FK_finding_organization" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_project" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_observer" FOREIGN KEY ("observerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_area" FOREIGN KEY ("areaId") REFERENCES "area"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_contractor" FOREIGN KEY ("contractorId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_category" FOREIGN KEY ("categoryId") REFERENCES "finding_category"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_subcategory" FOREIGN KEY ("subcategoryId") REFERENCES "finding_category"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_environmental_category" FOREIGN KEY ("environmentalCategoryId") REFERENCES "finding_category"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`
      CREATE INDEX "finding_record_number_idx" ON "finding" ("recordNumber");
      CREATE INDEX "finding_project_id_idx" ON "finding" ("projectId");
      CREATE INDEX "finding_status_idx" ON "finding" ("status");
      CREATE INDEX "finding_observer_id_idx" ON "finding" ("observerId");
    `);

    await queryRunner.query(`
      CREATE TABLE "finding_comment" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "authorId" text NOT NULL,
        "comment" text NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_finding_comment" PRIMARY KEY ("id"),
        CONSTRAINT "FK_finding_comment_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_comment_author" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
      CREATE INDEX "finding_comment_finding_id_idx" ON "finding_comment" ("findingId");
    `);

    await queryRunner.query(`
      CREATE TABLE "finding_workflow_event" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "actorId" text NOT NULL,
        "action" character varying NOT NULL,
        "fromStatus" character varying,
        "toStatus" character varying,
        "comment" text,
        "metadata" jsonb,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_finding_workflow_event" PRIMARY KEY ("id"),
        CONSTRAINT "FK_finding_workflow_event_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_workflow_event_actor" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
      CREATE INDEX "finding_workflow_event_finding_id_idx" ON "finding_workflow_event" ("findingId");
    `);

    await queryRunner.query(`
      CREATE TABLE "finding_target_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "findingId" uuid NOT NULL,
        "oldTargetDateTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "newTargetDateTime" TIMESTAMP WITH TIME ZONE NOT NULL,
        "reason" text NOT NULL,
        "requestedById" text NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "PK_finding_target_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_finding_target_history_finding" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_finding_target_history_requester" FOREIGN KEY ("requestedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
      CREATE INDEX "finding_target_history_finding_id_idx" ON "finding_target_history" ("findingId");
    `);

    await queryRunner.query(`
      CREATE SEQUENCE IF NOT EXISTS "finding_seq" START WITH 1 INCREMENT BY 1;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP SEQUENCE IF EXISTS "finding_seq";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding_target_history";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding_workflow_event";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding_comment";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "finding";`);
  }
}
