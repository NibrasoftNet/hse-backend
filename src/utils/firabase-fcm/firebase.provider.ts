import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { ConfigService } from '@nestjs/config';
import {
  HttpException,
  HttpStatus,
  Logger,
  type FactoryProvider,
} from '@nestjs/common';

export const FIREBASE_ADMIN = 'FIREBASE_ADMIN';
const FIREBASE_APP_NAME = 'hse-backend';

function normalizePrivateKey(privateKey: string): string {
  const normalized = privateKey
    .trim()
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');

  if (normalized.includes('-----BEGIN PRIVATE KEY-----')) {
    return `${normalized}\n`;
  }

  return `-----BEGIN PRIVATE KEY-----\n${normalized}\n-----END PRIVATE KEY-----\n`;
}

export const FirebaseProvider: FactoryProvider<App> = {
  provide: FIREBASE_ADMIN,
  useFactory: (configService: ConfigService): App => {
    const existingApp = getApps().find((app) => app.name === FIREBASE_APP_NAME);
    if (existingApp) {
      return existingApp;
    }

    try {
      const projectId = configService.getOrThrow<string>(
        'FIREBASE_MESSAGING_PROJECT_ID',
        { infer: true },
      );
      const clientEmail = configService.getOrThrow<string>(
        'FIREBASE_MESSAGING_CLIENT_EMAIL',
        { infer: true },
      );
      const privateKey = configService.getOrThrow<string>(
        'FIREBASE_MESSAGING_PRIVATE_KEY',
        { infer: true },
      );

      return initializeApp(
        {
          credential: cert({
            projectId,
            clientEmail,
            privateKey: normalizePrivateKey(privateKey),
          }),
        },
        FIREBASE_APP_NAME,
      );
    } catch (error: unknown) {
      Logger.error(
        'Firebase Admin initialization failed',
        error instanceof Error ? error.stack : undefined,
        'FirebaseProvider',
      );
      throw new HttpException(
        {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          errors: { firebase: 'Firebase initialization failed' },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  },
  inject: [ConfigService],
};
