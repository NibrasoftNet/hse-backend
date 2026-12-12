# Manage database migrations

Use TypeORM migrations to create and update the database. Runtime schema synchronization stays disabled in `DATABASE_SYNCHRONIZE=false` for normal development and deployed environments.

## Create a new database

1. Configure `.env` with an empty database.
2. Start PostgreSQL:

   ```bash
   docker compose -f docker-compose.dev.yml up -d postgres
   ```

3. Run the baseline and later migrations:

   ```bash
   pnpm migration:run
   ```

4. Start the API and check its readiness:

   ```bash
   pnpm start
   curl --fail http://localhost:5020/api/v1/health
   ```

## Adopt the baseline in an existing database

Use this process only for a database created by schema synchronization before the baseline migration existed.

1. Back up the database and test the backup on a separate instance.
2. Compare the existing schema with `1796431995927-baseline.ts`. Do not continue if they differ.
3. Register the baseline without running its table creation statements:

   ```sql
   INSERT INTO migrations ("timestamp", "name")
   SELECT 1796431995927, 'Baseline1796431995927'
   WHERE NOT EXISTS (
     SELECT 1 FROM migrations WHERE name = 'Baseline1796431995927'
   );
   ```

4. Confirm that TypeORM has no pending migrations or schema changes:

   ```bash
   pnpm migration:run
   pnpm migration:sql
   ```

The `migration:sql` script writes a report under `src/database/migrations`. Review the report. It must contain no schema changes.

## Add a migration

Generate a migration after changing entities:

```bash
pnpm migration:generate src/database/migrations/<timestamp>-<description>
```

Register new entities in `src/database/entities.ts`. Register new migrations in `src/database/migrations/index.ts`. These registries let TypeORM load schema classes without runtime file searches.

Review every statement. Add data migration and tenant-isolation steps when needed. Test the migration on an empty database and on a copy of an existing database.

Use a different database for verification without changing your main `.env`:

```bash
DATABASE_NAME=hse_migration_test pnpm migration:run
```

The TypeORM script preserves this command-line override.

## Deploy and roll back

Run migrations as a release step before starting the new application version. Keep `DATABASE_SYNCHRONIZE=false` in production.

The baseline migration does not support automatic rollback. It throws an error instead of dropping application tables. To roll back a release:

1. Stop scheduled jobs and new writes.
2. Start the previous compatible application release.
3. Keep additive tables and audit data in place.
4. Restore a database backup only after an approved recovery review.

Never run `schema:drop` to recover an environment.
