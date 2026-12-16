import { describe, expect, it } from 'vitest';
import { assertProductionEnvironment } from './production-environment.js';

const validProductionEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  APP_NAME: 'QAFCO HSE',
  APP_HOST: '0.0.0.0',
  APP_PORT: '5002',
  API_PREFIX: 'api',
  FRONTEND_DOMAIN:
    'https://hse-client.nibrasoft.com,https://hse-contractor.nibrasoft.com,https://hse-superadmin.nibrasoft.com',
  CLIENT_FRONTEND_URL: 'https://hse-client.nibrasoft.com',
  CONTRACTOR_FRONTEND_URL: 'https://hse-contractor.nibrasoft.com',
  BACKEND_DOMAIN: 'https://hse-backend.nibrasoft.com',
  BETTER_AUTH_URL: 'https://hse-backend.nibrasoft.com',
  AUTH_COOKIE_DOMAIN: 'nibrasoft.com',
  SEED_SUPERADMIN_EMAIL: 'admin@qafco.qa',
  SEED_SUPERADMIN_NAME: 'QAFCO Super Admin',
  SEED_SUPERADMIN_PASSWORD: 'a-secure-bootstrap-password',
  SEED_PROJECT_CONTRACTOR_SLUG: 'approved-contractor',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  SWAGGER_USERNAME: 'hse-docs',
  SWAGGER_PASSWORD: 'a-strong-password-with-32-chars',
  DATABASE_TYPE: 'postgres',
  DATABASE_HOST: 'postgres',
  DATABASE_PORT: '5432',
  DATABASE_USERNAME: 'hse_app',
  DATABASE_PASSWORD: 'database-password',
  DATABASE_NAME: 'hse',
  DATABASE_SYNCHRONIZE: 'false',
  ACCESS_KEY_ID: 'storage-access-key',
  SECRET_ACCESS_KEY: 'storage-secret-key',
  AWS_DEFAULT_S3_BUCKET: 'hse-bucket',
  AWS_S3_REGION: 'us-east-1',
  AWS_S3_ENDPOINT: 'https://files.qafco.qa',
  MAIL_TRANSPORT: 'smtp',
  MAIL_HOST: 'smtp.gmail.com',
  MAIL_PORT: '587',
  MAIL_USER: 'hse@qafco.qa',
  MAIL_PASSWORD: 'gmail-app-password',
  MAIL_SECURE: 'false',
  MAIL_REQUIRE_TLS: 'true',
  MAIL_FROM: 'hse@qafco.qa',
};

describe('assertProductionEnvironment', () => {
  it('does not apply production requirements outside production', () => {
    expect(() =>
      assertProductionEnvironment({ NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it('accepts a complete Gmail and Swarm production configuration', () => {
    expect(() =>
      assertProductionEnvironment({ ...validProductionEnvironment }),
    ).not.toThrow();
  });

  it('rejects missing and placeholder production values by variable name', () => {
    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        MAIL_PASSWORD: 'replace-with-a-google-app-password',
        AWS_S3_ENDPOINT: 'https://replace-with-rustfs-hostname',
      }),
    ).toThrow('AWS_S3_ENDPOINT, MAIL_PASSWORD');

    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        SEED_SUPERADMIN_PASSWORD: 'replace-with-password',
      }),
    ).toThrow('SEED_SUPERADMIN_PASSWORD');

    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        SEED_SUPERADMIN_EMAIL: 'admin@example.local',
      }),
    ).toThrow('SEED_SUPERADMIN_EMAIL');
  });

  it('requires a strong bootstrap password in production', () => {
    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        SEED_SUPERADMIN_PASSWORD: 'short',
      }),
    ).toThrow('SEED_SUPERADMIN_PASSWORD must be at least 12 characters');
  });

  it('rejects unsafe database, mail, and origin settings', () => {
    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        DATABASE_SYNCHRONIZE: 'true',
      }),
    ).toThrow('DATABASE_SYNCHRONIZE must be false');

    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        BETTER_AUTH_URL: 'https://other-host.nibrasoft.com',
      }),
    ).toThrow('BETTER_AUTH_URL must use the BACKEND_DOMAIN origin');

    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        MAIL_REQUIRE_TLS: 'false',
      }),
    ).toThrow('Gmail SMTP must use port 587 with required STARTTLS');
  });

  it('requires a clean HTTPS storage endpoint in production', () => {
    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        AWS_S3_ENDPOINT: 'http://storage-api.nibrasoft.com',
      }),
    ).toThrow('AWS_S3_ENDPOINT must use HTTPS');

    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        AWS_S3_ENDPOINT: 'https://storage-api.nibrasoft.com?token=secret',
      }),
    ).toThrow(
      'AWS_S3_ENDPOINT must not include credentials, a query, or a fragment',
    );
  });

  it('requires the auth cookie domain to cover backend and frontend hosts', () => {
    expect(() =>
      assertProductionEnvironment({
        ...validProductionEnvironment,
        AUTH_COOKIE_DOMAIN: 'other-domain.com',
      }),
    ).toThrow(
      'AUTH_COOKIE_DOMAIN must be a parent domain of BACKEND_DOMAIN and all frontend domains.',
    );
  });
});
