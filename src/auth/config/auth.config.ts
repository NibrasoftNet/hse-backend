import { registerAs } from '@nestjs/config';
import { IsOptional, IsString, IsUrl } from 'class-validator';
import validateConfig from '../../utils/validate-config.js';
import type { AuthConfig } from './auth-config.type.js';
import { trustedOrigins } from './trusted-origins.js';

class EnvironmentVariablesValidator {
  @IsString()
  @IsOptional()
  BETTER_AUTH_SECRET: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  BETTER_AUTH_URL: string;

  @IsString()
  @IsOptional()
  AUTH_JWT_SECRET: string;
}

export default registerAs<AuthConfig>('auth', () => {
  validateConfig(process.env, EnvironmentVariablesValidator);

  return {
    secret: process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_JWT_SECRET,
    baseUrl: process.env.BETTER_AUTH_URL ?? 'http://localhost:5020',
    trustedOrigins: trustedOrigins(),
    enableSchemaSync: process.env.DATABASE_SYNCHRONIZE === 'true',
    bootstrapAdminEmail: process.env.SEED_SUPERADMIN_EMAIL,
    cookieDomain: process.env.AUTH_COOKIE_DOMAIN,
  };
});
