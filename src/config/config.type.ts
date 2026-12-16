import { AppConfig } from './app-config.type.js';
import { AuthConfig } from '../auth/config/auth-config.type.js';
import { DatabaseConfig } from '../database/config/database-config.type.js';
import { FileConfig } from '../files/config/file-config.type.js';
import type { SeedConfig } from './seed-config.type.js';

export type AllConfigType = {
  app: AppConfig;
  auth: AuthConfig;
  database: DatabaseConfig;
  file: FileConfig;
  seed: SeedConfig;
  //mail: MailConfig;
};
