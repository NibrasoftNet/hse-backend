import { ConfigService } from '@nestjs/config';
import { HttpException, Logger } from '@nestjs/common';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseProvider } from './firebase.provider.js';

vi.mock('firebase-admin/app', () => ({
  cert: vi.fn(),
  getApps: vi.fn(),
  initializeApp: vi.fn(),
}));

function createConfig(privateKey = 'encoded-private-key'): ConfigService {
  return new ConfigService({
    FIREBASE_MESSAGING_PROJECT_ID: 'hse-project',
    FIREBASE_MESSAGING_CLIENT_EMAIL: 'firebase@example.com',
    FIREBASE_MESSAGING_PRIVATE_KEY: privateKey,
  });
}

describe('FirebaseProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes an escaped private key for the Firebase Admin credential', () => {
    const app = { name: 'hse-backend' } as App;
    const credential = { kind: 'credential' };
    vi.mocked(getApps).mockReturnValue([]);
    vi.mocked(cert).mockReturnValue(credential as never);
    vi.mocked(initializeApp).mockReturnValue(app);

    const result = FirebaseProvider.useFactory(
      createConfig('line-one\\nline-two'),
    );

    expect(result).toBe(app);
    expect(cert).toHaveBeenCalledWith({
      projectId: 'hse-project',
      clientEmail: 'firebase@example.com',
      privateKey:
        '-----BEGIN PRIVATE KEY-----\nline-one\nline-two\n-----END PRIVATE KEY-----\n',
    });
    expect(initializeApp).toHaveBeenCalledWith({ credential }, 'hse-backend');
  });

  it('accepts an existing PEM without adding duplicate headers', () => {
    vi.mocked(getApps).mockReturnValue([]);
    vi.mocked(cert).mockReturnValue({} as never);
    vi.mocked(initializeApp).mockReturnValue({ name: 'hse-backend' } as App);
    const pem =
      '-----BEGIN PRIVATE KEY-----\nline-one\n-----END PRIVATE KEY-----\n';

    void FirebaseProvider.useFactory(createConfig(pem));

    expect(cert).toHaveBeenCalledWith(
      expect.objectContaining({ privateKey: pem }),
    );
  });

  it('reuses the named app during hot reloads', () => {
    const existingApp = { name: 'hse-backend' } as App;
    vi.mocked(getApps).mockReturnValue([existingApp]);

    const result = FirebaseProvider.useFactory(new ConfigService());

    expect(result).toBe(existingApp);
    expect(initializeApp).not.toHaveBeenCalled();
    expect(cert).not.toHaveBeenCalled();
  });

  it('does not expose initialization errors to API callers', () => {
    vi.spyOn(Logger, 'error').mockImplementation(() => undefined);
    vi.mocked(getApps).mockReturnValue([]);
    vi.mocked(initializeApp).mockImplementation(() => {
      throw new Error('Sensitive initialization detail');
    });

    const error = (() => {
      try {
        void FirebaseProvider.useFactory(createConfig());
        return undefined;
      } catch (caught: unknown) {
        return caught;
      }
    })();

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getResponse()).toEqual({
      status: 500,
      errors: { firebase: 'Firebase initialization failed' },
    });
  });
});
