import { registerAs } from '@nestjs/config';
import { AppConfig } from './app-config.type.js';
import {
  frontendDomains,
  primaryFrontendDomain,
} from '../auth/config/trusted-origins.js';

import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsStrongPassword,
  IsUrl,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { EnvironmentEnum } from '../utils/general.enum.js';
import validateConfig from '../utils/validate-config.js';
import { assertProductionEnvironment } from './production-environment.js';

class EnvironmentVariablesValidator {
  @IsEnum(EnvironmentEnum)
  @IsOptional()
  NODE_ENV: EnvironmentEnum;

  @IsInt()
  @Min(0)
  @Max(65535)
  @IsNotEmpty()
  APP_PORT: number;

  @IsString()
  @IsOptional()
  APP_HOST: string;

  /**
   * The frontend origins, separated by commas.
   *
   * The workspace runs three frontends, so the variable may hold more than
   * one origin.
   */
  @IsString()
  @Matches(/^\s*(https?:\/\/[^,\s]+)(\s*,\s*https?:\/\/[^,\s]+)*\s*$/, {
    message: 'FRONTEND_DOMAIN must be a URL or a comma-separated list of URLs.',
  })
  @IsOptional()
  FRONTEND_DOMAIN: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  CLIENT_FRONTEND_URL: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  CONTRACTOR_FRONTEND_URL: string;

  @IsUrl({ require_tld: false })
  @IsOptional()
  BACKEND_DOMAIN: string;

  @IsString()
  @IsNotEmpty()
  API_PREFIX: string;

  @IsString()
  @IsOptional()
  APP_FALLBACK_LANGUAGE: string;

  @IsString()
  @IsOptional()
  APP_HEADER_LANGUAGE: string;

  @IsNotEmpty()
  @IsString()
  SWAGGER_USERNAME: string;

  @IsNotEmpty()
  @IsString()
  @IsStrongPassword({
    minLength: 1,
    minLowercase: 0,
    minNumbers: 0,
    minSymbols: 0,
    minUppercase: 0,
  })
  SWAGGER_PASSWORD: string;
}

export default registerAs<AppConfig>('app', () => {
  assertProductionEnvironment(process.env);
  validateConfig(process.env, EnvironmentVariablesValidator);
  const configuredFrontendDomains = frontendDomains();

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    name: process.env.APP_NAME || 'app',
    workingDirectory: process.env.PWD || process.cwd(),
    frontendDomain: primaryFrontendDomain(),
    clientFrontendUrl:
      process.env.CLIENT_FRONTEND_URL ??
      configuredFrontendDomains[0] ??
      'http://localhost:4002',
    contractorFrontendUrl:
      process.env.CONTRACTOR_FRONTEND_URL ??
      configuredFrontendDomains[1] ??
      'http://localhost:4003',
    backendDomain: process.env.BACKEND_DOMAIN ?? 'http://localhost:5020',
    host: process.env.APP_HOST ?? '0.0.0.0',
    port: process.env.APP_PORT
      ? parseInt(process.env.APP_PORT, 10)
      : process.env.PORT
        ? parseInt(process.env.PORT, 10)
        : 3000,
    apiPrefix: process.env.API_PREFIX || 'api',
    fallbackLanguage: process.env.APP_FALLBACK_LANGUAGE || 'en',
    headerLanguage: process.env.APP_HEADER_LANGUAGE || 'x-custom-lang',
    swaggerUsername: process.env.SWAGGER_USERNAME || 'hse-swagger-auth',
    swaggerPassword: process.env.SWAGGER_PASSWORD || 'hse@swagger123',
  };
});
