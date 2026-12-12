import type { MigrationInterface, QueryRunner } from 'typeorm';

export class FindingCategories1796471000000 implements MigrationInterface {
  name = 'FindingCategories1796471000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "finding_category" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "slug" character varying NOT NULL, "type" character varying NOT NULL, "parentId" uuid, "active" boolean NOT NULL DEFAULT true, "sortOrder" integer NOT NULL DEFAULT 0, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_finding_category_name" UNIQUE ("name"), CONSTRAINT "UQ_finding_category_slug" UNIQUE ("slug"), CONSTRAINT "PK_finding_category" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "finding_category_parent_idx" ON "finding_category" ("parentId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "finding_category_type_active_idx" ON "finding_category" ("type", "active")`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_category" ADD CONSTRAINT "FK_finding_category_parent" FOREIGN KEY ("parentId") REFERENCES "finding_category"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "finding_category" DROP CONSTRAINT "FK_finding_category_parent"`,
    );
    await queryRunner.query(`DROP TABLE "finding_category"`);
  }
}
