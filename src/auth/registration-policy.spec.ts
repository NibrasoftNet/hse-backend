import { describe, expect, it } from 'vitest';
import {
  assertPublicEmailSignUpAllowed,
  canCreateOrganization,
} from './registration-policy.js';

describe('registration policy', () => {
  it('rejects public HTTP sign-up while allowing internal invitation calls', () => {
    expect(() =>
      assertPublicEmailSignUpAllowed(
        new Request('http://localhost:5020/api/auth/sign-up/email'),
      ),
    ).toThrow('Public account registration is disabled');

    expect(() => assertPublicEmailSignUpAllowed()).not.toThrow();
  });

  it('allows organization creation only for the bootstrap administrator', () => {
    expect(
      canCreateOrganization(
        { email: 'ADMIN@example.com' },
        'admin@example.com',
      ),
    ).toBe(true);
    expect(
      canCreateOrganization({ email: 'user@example.com' }, 'admin@example.com'),
    ).toBe(false);
    expect(canCreateOrganization({ email: 'user@example.com' })).toBe(false);
  });
});
