import { afterEach, describe, expect, it, vi } from 'vitest';
import { frontendDomains, trustedOrigins } from './trusted-origins.js';

describe('trustedOrigins', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('includes all configured frontend domains and the Swagger/backend origin', () => {
    vi.stubEnv(
      'FRONTEND_DOMAIN',
      'https://client.example.com, https://contractor.example.com',
    );
    vi.stubEnv('BACKEND_DOMAIN', 'https://hse-backend.nibrasoft.com');

    expect(frontendDomains()).toEqual([
      'https://client.example.com',
      'https://contractor.example.com',
    ]);
    expect(trustedOrigins()).toEqual([
      'https://client.example.com',
      'https://contractor.example.com',
      'https://hse-backend.nibrasoft.com',
    ]);
  });
});
