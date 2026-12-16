import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { createAuth, type PasswordResetEmailHandler } from './create-auth.js';

function createAuthWithAccount(
  account: { active: boolean; emailVerified: boolean },
  sendPasswordResetEmail?: PasswordResetEmailHandler,
  cookieDomain?: string,
) {
  const dataSource = {
    getRepository: vi.fn(() => ({
      findOne: vi.fn().mockResolvedValue({ id: 'user-id', ...account }),
    })),
  } as unknown as DataSource;
  const auth = createAuth(
    dataSource,
    {
      baseUrl: 'http://localhost:5020',
      secret: 'active-user-test-secret-32-characters',
      trustedOrigins: [],
      enableSchemaSync: false,
      cookieDomain,
    },
    { sendPasswordResetEmail },
  );
  return { auth, dataSource };
}

describe('deactivated account session policy', () => {
  it('configures Better Auth to share cookies with the configured parent domain', () => {
    const { auth } = createAuthWithAccount(
      { active: true, emailVerified: true },
      undefined,
      'nibrasoft.com',
    );

    expect(auth.options.advanced?.crossSubDomainCookies).toEqual({
      enabled: true,
      domain: 'nibrasoft.com',
    });
  });

  it('rejects session creation for a deactivated user', async () => {
    const { auth } = createAuthWithAccount({
      active: false,
      emailVerified: true,
    });
    const before = auth.options.databaseHooks?.session?.create?.before;

    await expect(before?.({ userId: 'user-id' } as never)).rejects.toThrow(
      'This account is deactivated',
    );
  });

  it('allows session creation for an active user', async () => {
    const { auth } = createAuthWithAccount({
      active: true,
      emailVerified: true,
    });
    const before = auth.options.databaseHooks?.session?.create?.before;

    await expect(
      before?.({ userId: 'user-id' } as never),
    ).resolves.toBeUndefined();
  });

  it('sends password reset email only to an active, verified account', async () => {
    const sendPasswordResetEmail = vi.fn(async () => undefined);
    const { auth } = createAuthWithAccount(
      { active: true, emailVerified: true },
      sendPasswordResetEmail,
    );
    const sendResetPassword = auth.options.emailAndPassword?.sendResetPassword;

    await sendResetPassword?.({
      user: {
        id: 'user-id',
        email: 'user@example.com',
        name: 'Qafco User',
        active: true,
        emailVerified: true,
      },
      url: 'https://client.example/reset-password?token=token',
      token: 'token',
    } as never);

    expect(sendPasswordResetEmail).toHaveBeenCalledWith({
      user: { email: 'user@example.com', name: 'Qafco User' },
      url: 'https://client.example/reset-password?token=token',
      token: 'token',
    });
  });

  it.each([
    { active: false, emailVerified: true },
    { active: true, emailVerified: false },
  ])(
    'does not send a password reset email for account state %o',
    async (account) => {
      const sendPasswordResetEmail = vi.fn(async () => undefined);
      const { auth } = createAuthWithAccount(account, sendPasswordResetEmail);
      const sendResetPassword =
        auth.options.emailAndPassword?.sendResetPassword;

      await sendResetPassword?.({
        user: {
          id: 'user-id',
          email: 'user@example.com',
          name: 'Qafco User',
          active: account.active,
          emailVerified: account.emailVerified,
        },
        url: 'https://client.example/reset-password?token=token',
        token: 'token',
      } as never);

      expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    },
  );
});
