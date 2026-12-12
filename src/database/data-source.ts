import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { OrderedEntitySubscriber } from '../utils/repository/subscribers/ordered-entity.subscriber.js';
import { SnakeCaseNamingStrategy } from './naming-strategies/snake-case-naming.strategy.js';
import { DatabaseEntities } from './entities.js';
import { DatabaseMigrations } from './migrations/index.js';

export const AppDataSource = new DataSource({
  type: process.env.DATABASE_TYPE || 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DATABASE_HOST,
  port: process.env.DATABASE_PORT
    ? parseInt(process.env.DATABASE_PORT, 10)
    : 5436,
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database:
    process.env.NODE_ENV === 'test'
      ? process.env.DATABASE_TEST_NAME
      : process.env.DATABASE_NAME,
  synchronize: process.env.DATABASE_SYNCHRONIZE === 'true',
  dropSchema: false,
  keepConnectionAlive: true,
  namingStrategy: new SnakeCaseNamingStrategy(),
  // This DataSource is used by the TypeORM/Better Auth CLIs. Keep query
  // logging off so `schema:log` can be redirected to a clean .sql file.
  // Runtime logging is configured separately in TypeOrmConfigService.
  logging: false,
  entities: [...DatabaseEntities],
  migrations: [...DatabaseMigrations],
  subscribers: [OrderedEntitySubscriber],
  cli: {
    entitiesDir: 'src',
    migrationsDir: 'src/database/migrations',
    subscribersDir: 'src/utils/repository/subscribers/',
  },
  extra: {
    // based on https://node-postgres.com/api/pool
    // max connection pool size
    max: process.env.DATABASE_MAX_CONNECTIONS
      ? parseInt(process.env.DATABASE_MAX_CONNECTIONS, 10)
      : 100,
    ssl:
      process.env.DATABASE_SSL_ENABLED === 'true'
        ? {
            rejectUnauthorized:
              process.env.DATABASE_REJECT_UNAUTHORIZED === 'true',
            ca: process.env.DATABASE_CA ?? undefined,
            key: process.env.DATABASE_KEY ?? undefined,
            cert: process.env.DATABASE_CERT ?? undefined,
          }
        : undefined,
  },
} as DataSourceOptions);
