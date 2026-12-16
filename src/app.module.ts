import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import appConfig from './config/app.config.js';
import authConfig from './auth/config/auth.config.js';
import databaseConfig from './database/config/database.config.js';
import fileConfig from './files/config/file.config.js';
import seedConfig from './config/seed.config.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { TypeOrmConfigService } from './database/typeorm-config.service.js';
import { AutomapperModule } from '@automapper/nestjs';
import { classes } from '@automapper/classes';
import { HealthModule } from './health/health.module.js';
import { FilesModule } from './files/files.module.js';
import { WinstonLoggerModule } from './logger/winston-logger.module.js';
import { AuthModule, AuthService } from '@thallesp/nestjs-better-auth';
import { createAuth } from './auth/create-auth.js';
import { RbacExampleModule } from './auth/rbac-example/rbac-example.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { InvitationsModule } from './invitations/invitations.module.js';
import { MailModule } from './mail/mail.module.js';
import { MailService } from './mail/mail.service.js';
import type { AllConfigType } from './config/config.type.js';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { RequestIdMiddleware } from './logger/request-id.middleware.js';
import { AdminModule } from './admin/admin.module.js';
import { AuditModule } from './admin/audit.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AccessModule } from './access/access.module.js';
import { FindingsModule } from './findings/findings.module.js';
import { FindingsCategoriesModule } from './findings-categories/findings-categories.module.js';
import { MasterDataModule } from './master-data/master-data.module.js';
import { FindingsLifecycleModule } from './findings-lifecycle/findings-lifecycle.module.js';
import { InternalPoolsModule } from './internal-pools/internal-pools.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { GraphileWorkerModule } from 'nestjs-graphile-worker';
import { NotificationModule } from './notification/notification.module.js';
import { StorageModule } from '@nestjs/storage';
import { createStorageOptions } from '@/files/config/storage.config.js';
import { AwsS3Module } from './utils/aws-s3/aws-s3.module.js';
import { ProductionBootstrapSeedService } from './database/seeds/production-bootstrap-seed.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        authConfig,
        databaseConfig,
        fileConfig,
        seedConfig,
        //mailConfig,
        //googleConfig,
      ],
      envFilePath:
        process.env.NODE_ENV === 'production'
          ? ['.env.production', '.env']
          : ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      useClass: TypeOrmConfigService,
      dataSourceFactory: async (options?: DataSourceOptions) => {
        if (!options) {
          throw new Error(
            'DataSourceOptions are required to create DataSource',
          );
        }

        return new DataSource(options).initialize();
      },
    }),
    AuthModule.forRootAsync({
      isGlobal: true,
      imports: [TypeOrmModule, MailModule],
      inject: [DataSource, ConfigService, MailService],
      useFactory: (
        dataSource: DataSource,
        configService: ConfigService<AllConfigType>,
        mailService: MailService,
      ) => ({
        auth: createAuth(
          dataSource,
          {
            appName: configService.get('app.name', { infer: true }),
            baseUrl: configService.getOrThrow('auth.baseUrl', { infer: true }),
            secret: configService.get('auth.secret', { infer: true }),
            trustedOrigins: configService.getOrThrow('auth.trustedOrigins', {
              infer: true,
            }),
            enableSchemaSync: configService.getOrThrow(
              'auth.enableSchemaSync',
              { infer: true },
            ),
            bootstrapAdminEmail: configService.get('auth.bootstrapAdminEmail', {
              infer: true,
            }),
            cookieDomain: configService.get('auth.cookieDomain', {
              infer: true,
            }),
          },
          {
            sendVerificationEmail: async ({ user, url }) => {
              await mailService.sendEmailVerification(user.email, {
                name: user.name,
                url,
              });
            },
            sendPasswordResetEmail: async ({ user, url }) => {
              await mailService.sendPasswordReset(user.email, {
                name: user.name,
                url,
              });
            },
          },
        ),
      }),
    }),
    AutomapperModule.forRoot({
      strategyInitializer: classes(),
    }),
    StorageModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createStorageOptions,
    }),
    // Keeps the bucket in place and offers the presigned upload URLs.
    AwsS3Module,
    MailModule,
    HealthModule,
    FilesModule,
    RbacExampleModule,
    ProjectsModule,
    InvitationsModule,
    WinstonLoggerModule,
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
    }),
    EventEmitterModule.forRoot(),
    AuditModule,
    AdminModule,
    AccessModule,
    FindingsModule,
    FindingsCategoriesModule,
    MasterDataModule,
    FindingsLifecycleModule,
    InternalPoolsModule,
    AnalyticsModule,
    GraphileWorkerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AllConfigType>) => {
        const connectionString = buildDatabaseConnectionString(configService);
        return {
          connectionString,
          concurrency: 4,
        };
      },
    }),
    NotificationModule,
  ],
  controllers: [],
  providers: [
    {
      provide: ProductionBootstrapSeedService,
      useFactory: (
        dataSource: DataSource,
        configService: ConfigService<AllConfigType>,
        authService: AuthService<ReturnType<typeof createAuth>>,
      ) =>
        new ProductionBootstrapSeedService(
          dataSource,
          configService,
          authService,
        ),
      inject: [DataSource, ConfigService, AuthService],
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}

function buildDatabaseConnectionString(
  configService: ConfigService<AllConfigType>,
): string {
  const url = configService.get('database.url', { infer: true });
  if (url) {
    return url;
  }

  const host = configService.get('database.host', { infer: true });
  const port = configService.get('database.port', { infer: true });
  const username = configService.get('database.username', { infer: true });
  const password = configService.get('database.password', { infer: true });
  const name = configService.get('database.name', { infer: true });

  if (!host || !username || !name) {
    throw new Error(
      'A PostgreSQL connection is required for scheduled notifications.',
    );
  }

  return `postgresql://${encodeURIComponent(username)}:${encodeURIComponent(
    password ?? '',
  )}@${host}:${port ?? 5432}/${name}`;
}
