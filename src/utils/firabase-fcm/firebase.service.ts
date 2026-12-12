import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { App } from 'firebase-admin/app';
import {
  getMessaging,
  type Messaging,
  type MulticastMessage,
} from 'firebase-admin/messaging';
import { FIREBASE_ADMIN } from './firebase.provider.js';

@Injectable()
export class FirebaseMessagingService {
  private readonly messaging: Messaging;
  private readonly logger = new Logger(FirebaseMessagingService.name);

  constructor(@Inject(FIREBASE_ADMIN) firebaseApp: App) {
    this.messaging = getMessaging(firebaseApp);
  }

  async sendNotification(payload: MulticastMessage): Promise<void> {
    if (payload.tokens.length === 0) {
      throw new BadRequestException({
        errors: { firebase: 'At least one FCM registration token is required' },
      });
    }

    try {
      const response = await this.messaging.sendEachForMulticast(payload);

      if (response.failureCount > 0) {
        const errorCodes = [
          ...new Set(
            response.responses
              .map((result) => result.error?.code)
              .filter((code): code is string => Boolean(code)),
          ),
        ];
        this.logger.warn(
          `FCM delivery partially or fully failed: ${response.failureCount} failure(s), codes: ${errorCodes.join(', ') || 'unknown'}`,
        );
        throw new HttpException(
          {
            status: HttpStatus.FAILED_DEPENDENCY,
            errors: {
              firebase: `Failed to send ${response.failureCount} notification(s)`,
              errorCodes,
            },
          },
          HttpStatus.FAILED_DEPENDENCY,
        );
      }

      this.logger.log(
        `FCM notifications sent successfully: ${response.successCount}`,
      );
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }

      this.logger.error(
        'FCM delivery request failed',
        error instanceof Error ? error.stack : undefined,
      );
      throw new HttpException(
        {
          status: HttpStatus.FAILED_DEPENDENCY,
          errors: { firebase: 'Failed to send notifications' },
        },
        HttpStatus.FAILED_DEPENDENCY,
      );
    }
  }
}
