import type { MigrationInterface, QueryRunner } from 'typeorm';

export class MasterData1796472000000 implements MigrationInterface {
  name = 'MasterData1796472000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "area" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "parentId" uuid, "active" boolean NOT NULL DEFAULT true, "sortOrder" integer NOT NULL DEFAULT 0, CONSTRAINT "UQ_area_parent_name" UNIQUE ("parentId", "name"), CONSTRAINT "PK_area" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "area" ADD CONSTRAINT "FK_area_parent" FOREIGN KEY ("parentId") REFERENCES "area"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE TABLE "finding_master_value" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "type" character varying NOT NULL, "value" character varying NOT NULL, "sortOrder" integer NOT NULL DEFAULT 0, "active" boolean NOT NULL DEFAULT true, CONSTRAINT "UQ_finding_master_value" UNIQUE ("type", "value"), CONSTRAINT "PK_finding_master_value" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "document_control" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "revisionNumber" character varying NOT NULL, "revisionDate" date NOT NULL, "preparedBy" character varying NOT NULL, "verifiedBy" character varying NOT NULL, "approvedBy" character varying NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_document_control_code" UNIQUE ("code"), CONSTRAINT "PK_document_control" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "document_control"`);
    await queryRunner.query(`DROP TABLE "finding_master_value"`);
    await queryRunner.query(
      `ALTER TABLE "area" DROP CONSTRAINT "FK_area_parent"`,
    );
    await queryRunner.query(`DROP TABLE "area"`);
  }
}
