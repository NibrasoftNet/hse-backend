import { BadRequestException, HttpException } from '@nestjs/common';
import type { App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseMessagingService } from './firebase.service.js';

const { sendEachForMulticastMock } = vi.hoisted(() => ({
  sendEachForMulticastMock: vi.fn(),
}));

vi.mock('firebase-admin/messaging', () => ({
  getMessaging: vi.fn(() => ({
    sendEachForMulticast: sendEachForMulticastMock,
  })),
}));

describe('FirebaseMessagingService', () => {
  let service: FirebaseMessagingService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new FirebaseMessagingService({ name: 'hse-backend' } as App);
  });

  it('sends a multicast notification through the initialized app', async () => {
    sendEachForMulticastMock.mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      responses: [{ success: true, messageId: 'message-id' }],
    });
    const payload = {
      tokens: ['registration-token'],
      notification: { title: 'Finding assigned' },
    };

    await expect(service.sendNotification(payload)).resolves.toBeUndefined();

    expect(getMessaging).toHaveBeenCalledWith({ name: 'hse-backend' });
    expect(sendEachForMulticastMock).toHaveBeenCalledWith(payload);
  });

  it('rejects an empty recipient list before calling FCM', async () => {
    await expect(
      service.sendNotification({ tokens: [] }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(sendEachForMulticastMock).not.toHaveBeenCalled();
  });

  it('reports partial failures once with provider error codes', async () => {
    sendEachForMulticastMock.mockResolvedValue({
      successCount: 1,
      failureCount: 1,
      responses: [
        { success: true, messageId: 'message-id' },
        {
          success: false,
          error: {
            code: 'messaging/invalid-registration-token',
            message: 'Sensitive provider detail',
          },
        },
      ],
    });

    const error = await service
      .sendNotification({ tokens: ['valid-token', 'expired-token'] })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(424);
    expect((error as HttpException).getResponse()).toEqual({
      status: 424,
      errors: {
        firebase: 'Failed to send 1 notification(s)',
        errorCodes: ['messaging/invalid-registration-token'],
      },
    });
  });

  it('does not expose transport errors to API callers', async () => {
    sendEachForMulticastMock.mockRejectedValue(
      new Error('Sensitive provider detail'),
    );

    const error = await service
      .sendNotification({ tokens: ['registration-token'] })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getResponse()).toEqual({
      status: 424,
      errors: { firebase: 'Failed to send notifications' },
    });
    expect(
      JSON.stringify((error as HttpException).getResponse()),
    ).not.toContain('Sensitive provider detail');
  });
});
