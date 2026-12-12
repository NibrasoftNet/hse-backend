import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Brings the foreign keys and the timestamp defaults of the findings tables
 * to the names and defaults the entities produce.
 *
 * The earlier migrations named their constraints by hand, so TypeORM sees a
 * difference on every schema check even though the relations are the same.
 * Renaming them keeps `schema:log` empty, which makes the next drift visible.
 */
export class NormalizeFindingsConstraints1796481000000
  implements MigrationInterface
{
  name = 'NormalizeFindingsConstraints1796481000000';

  private readonly renames: Array<[string, string, string]> = [
    ['area', 'FK_area_parent', 'FK_f2b11f740f68f3ccc2857a1f140'],
    [
      'finding_category',
      'FK_finding_category_parent',
      'FK_4445ae0d5f92455985a4a9b621d',
    ],
    [
      'finding',
      'FK_finding_organization',
      'FK_52458d103fdeccd15eca59978c6',
    ],
    ['finding', 'FK_finding_project', 'FK_b8132078b91c3ce0d406507ad24'],
    ['finding', 'FK_finding_observer', 'FK_bd7605d0978496b2059e31491a9'],
    ['finding', 'FK_finding_area', 'FK_73c34778a04d058836d42621e53'],
    [
      'finding',
      'FK_finding_contractor',
      'FK_1487650aa1d4e3c86f842cb7ac5',
    ],
    ['finding', 'FK_finding_category', 'FK_5f5ee8a4552300650f5fb4b2467'],
    [
      'finding',
      'FK_finding_subcategory',
      'FK_e2f36711ceb4a7326f318002fad',
    ],
    [
      'finding',
      'FK_finding_environmental_category',
      'FK_134eb1b6cf50b65131c286275b9',
    ],
    [
      'finding_comment',
      'FK_finding_comment_finding',
      'FK_b95c22598eee2eec4eaec8e2556',
    ],
    [
      'finding_comment',
      'FK_finding_comment_author',
      'FK_fcd42e85142c58940e80d2d8688',
    ],
    [
      'finding_cycle',
      'FK_finding_cycle_finding',
      'FK_ca6880fe7571149e9711cda7916',
    ],
    [
      'finding_cycle',
      'FK_finding_cycle_creator',
      'FK_3cdd69c5bbafe733b01d65bba58',
    ],
    [
      'finding_target_history',
      'FK_finding_target_history_finding',
      'FK_239939730be60bf56ab7b046197',
    ],
    [
      'finding_target_history',
      'FK_finding_target_history_requester',
      'FK_9dac10e0e399cdf226a6e511fc7',
    ],
    [
      'finding_target_history',
      'FK_finding_target_history_decider',
      'FK_1e1c7ef982e0097220af1d46f2b',
    ],
    [
      'pool_snapshot',
      'FK_pool_snapshot_finding',
      'FK_1e358103f1db47101af62fa3ab2',
    ],
    [
      'finding_claim_attempt',
      'FK_finding_claim_finding',
      'FK_1ef6556eda623483cab3ff8d452',
    ],
    [
      'finding_claim_attempt',
      'FK_finding_claim_user',
      'FK_a992a398bc5e4dd30b14004eb06',
    ],
    [
      'notification_recipient',
      'notification_recipient_notification_id_fkey',
      'FK_f6ebcb1bb7f7f55e33cf8488065',
    ],
    [
      'notification_delivery',
      'notification_delivery_recipient_id_fkey',
      'FK_aa84c67edc889840c6c945753f6',
    ],
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, from, to] of this.renames) {
      await queryRunner.query(
        `ALTER TABLE "${table}" RENAME CONSTRAINT "${from}" TO "${to}"`,
      );
    }

    // The attachments of a finding and of a lifecycle step point at the files
    // and at the users that uploaded them.
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" ADD CONSTRAINT "FK_aa083fc8d40be980737b0e82abb" FOREIGN KEY ("findingId") REFERENCES "finding"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" ADD CONSTRAINT "FK_51378616273fc5b33616a50fcc0" FOREIGN KEY ("fileId") REFERENCES "file"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" ADD CONSTRAINT "FK_9a0bab0c1c8789915b2c3b317af" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" ADD CONSTRAINT "FK_004bbdc8f426d697b8d48f86f9f" FOREIGN KEY ("lifecycleId") REFERENCES "finding_cycle"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" ADD CONSTRAINT "FK_e78a71d75d778a79dcf0de95f4b" FOREIGN KEY ("fileId") REFERENCES "file"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" ADD CONSTRAINT "FK_330d59087e333f9405c9ca023a5" FOREIGN KEY ("uploadedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    // The timestamp columns use the default of the entities.
    await queryRunner.query(
      `ALTER TABLE "finding" ALTER COLUMN "created_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" ALTER COLUMN "updated_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_comment" ALTER COLUMN "createdAt" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "created_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "updated_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_target_history" ALTER COLUMN "createdAt" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "created_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "updated_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" ALTER COLUMN "created_at" SET DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" ALTER COLUMN "updated_at" SET DEFAULT now()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_claim_attempt" ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "pool_snapshot" ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_target_history" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_cycle" ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding_comment" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" ALTER COLUMN "updated_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );
    await queryRunner.query(
      `ALTER TABLE "finding" ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP`,
    );

    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" DROP CONSTRAINT "FK_330d59087e333f9405c9ca023a5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" DROP CONSTRAINT "FK_e78a71d75d778a79dcf0de95f4b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_lifecycle_attachments" DROP CONSTRAINT "FK_004bbdc8f426d697b8d48f86f9f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" DROP CONSTRAINT "FK_9a0bab0c1c8789915b2c3b317af"`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" DROP CONSTRAINT "FK_51378616273fc5b33616a50fcc0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "findings_attachments" DROP CONSTRAINT "FK_aa083fc8d40be980737b0e82abb"`,
    );

    for (const [table, , from] of this.renames) {
      await queryRunner.query(
        `ALTER TABLE "${table}" RENAME CONSTRAINT "${from}" TO "${this.oldName(table, from)}"`,
      );
    }
  }

  private oldName(table: string, generated: string): string {
    const found = this.renames.find(
      ([name, , target]) => name === table && target === generated,
    );
    return found ? found[1] : generated;
  }
}
