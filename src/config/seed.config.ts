import { registerAs } from '@nestjs/config';
import type { SeedConfig } from './seed-config.type.js';

export default registerAs<SeedConfig>('seed', () => ({
  superAdminEmail: process.env.SEED_SUPERADMIN_EMAIL,
  superAdminName: process.env.SEED_SUPERADMIN_NAME,
  superAdminPassword: process.env.SEED_SUPERADMIN_PASSWORD,
  projectContractorSlug: process.env.SEED_PROJECT_CONTRACTOR_SLUG,
}));
