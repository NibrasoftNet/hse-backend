import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AdminUsers1796470000000 implements MigrationInterface {
  name = 'AdminUsers1796470000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user" ADD "active" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "departmentFunction" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "areaOfResponsibility" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "certificationCompetency" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "shiftRoster" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "poolIncluded" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" ADD "poolExcluded" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_event" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "actorUserId" text, "action" character varying NOT NULL, "resourceType" character varying NOT NULL, "resourceId" text, "endpoint" character varying, "payload" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_audit_event" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "audit_actor_idx" ON "audit_event" ("actorUserId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "audit_resource_idx" ON "audit_event" ("resourceType", "resourceId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "audit_event"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "poolExcluded"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "poolIncluded"`);
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "shiftRoster"`);
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "certificationCompetency"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "areaOfResponsibility"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user" DROP COLUMN "departmentFunction"`,
    );
    await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "active"`);
  }
}
