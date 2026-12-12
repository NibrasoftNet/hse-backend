import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { createAuth } from './create-auth.js';

function createAuthWithActiveState(active: boolean) {
  const dataSource = {
    getRepository: vi.fn(() => ({
      findOne: vi.fn().mockResolvedValue({ id: 'user-id', active }),
    })),
  } as unknown as DataSource;
  return createAuth(dataSource, {
    baseUrl: 'http://localhost:5020',
    secret: 'active-user-test-secret-32-characters',
    trustedOrigins: [],
    enableSchemaSync: false,
  });
}

describe('deactivated account session policy', () => {
  it('rejects session creation for a deactivated user', async () => {
    const auth = createAuthWithActiveState(false);
    const before = auth.options.databaseHooks?.session?.create?.before;

    await expect(before?.({ userId: 'user-id' } as never)).rejects.toThrow(
      'This account is deactivated',
    );
  });

  it('allows session creation for an active user', async () => {
    const auth = createAuthWithActiveState(true);
    const before = auth.options.databaseHooks?.session?.create?.before;

    await expect(
      before?.({ userId: 'user-id' } as never),
    ).resolves.toBeUndefined();
  });
});
