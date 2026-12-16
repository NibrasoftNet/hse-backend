import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import type { AllConfigType } from '../config/config.type.js';
import { TypeOrmConfigService } from './typeorm-config.service.js';

function createTypeOrmOptions(nodeEnv: string) {
  const configService = {
    get: (key: string) => {
      if (key === 'app.nodeEnv') {
        return nodeEnv;
      }

      if (key === 'database.synchronize') {
        return false;
      }

      return undefined;
    },
  } as unknown as ConfigService<AllConfigType>;

  return new TypeOrmConfigService(configService).createTypeOrmOptions();
}

describe('TypeOrmConfigService', () => {
  it('runs registered migrations in production without enabling synchronization', () => {
    const options = createTypeOrmOptions('production');

    expect(options.migrationsRun).toBe(true);
    expect(options.synchronize).toBe(false);
  });

  it('does not automatically run migrations outside production', () => {
    expect(createTypeOrmOptions('development').migrationsRun).toBe(false);
  });
});