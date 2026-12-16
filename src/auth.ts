import { createAuth } from './auth/create-auth.js';
import { AppDataSource } from './database/data-source.js';
import type { AuthConfig } from './auth/config/auth-config.type.js';
import { trustedOrigins } from './auth/config/trusted-origins.js';

/**
 * Better Auth CLI entry point.
 *
 * `npx auth generate` (or `pnpm auth generate`) searches for `auth.ts` and
 * expects a configured instance exported as `auth` or as the default export.
 * The Nest runtime builds its own instance through `AuthModule`; this file
 * only exists so the CLI can read the adapter configuration.
 */
const config: AuthConfig = {
  appName: process.env.APP_NAME ?? 'app',
  secret: process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_JWT_SECRET,
  baseUrl:
    process.env.BETTER_AUTH_URL ??
    process.env.BACKEND_DOMAIN ??
    'http://localhost:5020',
  trustedOrigins: trustedOrigins(),
  enableSchemaSync: process.env.DATABASE_SYNCHRONIZE === 'true',
  bootstrapAdminEmail: process.env.SEED_SUPERADMIN_EMAIL,
  cookieDomain: process.env.AUTH_COOKIE_DOMAIN,
};

export const auth = createAuth(AppDataSource, config);
export default auth;
