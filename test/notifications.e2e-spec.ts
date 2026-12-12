import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { VersioningType } from '@nestjs/common';
import { NodeAdapter } from '@nestjs/platform-node';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { Organization } from '../src/auth/entities/organization.entity.js';
import { User } from '../src/auth/entities/user.entity.js';
import { Member } from '../src/auth/entities/member.entity.js';
import { Session } from '../src/auth/entities/session.entity.js';
import {
  OrganizationRole,
  OrganizationType,
} from '../src/auth/organization/organization.constants.js';
import { NotificationService } from '../src/notification/notification.service.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationEventType,
} from '../src/notification/notification.enum.js';
import { NotificationDeliveryEntity } from '../src/notification/entities/notification-delivery.entity.js';
import { NotificationRecipientEntity } from '../src/notification/entities/notification-recipient.entity.js';
import { NotificationEntity } from '../src/notification/entities/notification.entity.js';
import { HttpExceptionFilter } from '../src/utils/exceptions/http-exception.filter.js';
import { ResponseInterceptor } from '../src/utils/interceptors/response.interceptor.js';
import { WinstonLoggerService } from '../src/logger/winston-logger.service.js';

const TOKEN = randomUUID();

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let userId: string;
  let notifications: NotificationService;
  let immediateId: string;
  let scheduledId: string;

  beforeAll(async () => {
    process.env.DATABASE_NAME = 'hse_notifications_test';
    process.env.DATABASE_SYNCHRONIZE = 'false';
    process.env.NOTIFICATION_WORKER_ENABLED = 'false';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication(new NodeAdapter());
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalFilters(
      new HttpExceptionFilter(app.get(WinstonLoggerService)),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
    dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    await dataSource.query('DELETE FROM notification_delivery');
    await dataSource.query('DELETE FROM notification_recipient');
    await dataSource.query('DELETE FROM notification');
    await dataSource.query('DELETE FROM device_token');
    const jobsTable = (await dataSource.query(
      "SELECT to_regclass('graphile_worker._private_jobs') AS table",
    )) as Array<{ table: string | null }>;
    if (jobsTable[0]?.table) {
      await dataSource.query('DELETE FROM graphile_worker._private_jobs');
    }
    notifications = app.get(NotificationService);

    const organizationRepository = dataSource.getRepository(Organization);
    const organization = await organizationRepository.save(
      organizationRepository.create({
        id: randomUUID(),
        name: 'Notification Organization',
        slug: `notification-${randomUUID()}`,
        type: OrganizationType.CLIENT,
        createdAt: new Date(),
      }),
    );
    const user = await dataSource.getRepository(User).save(
      dataSource.getRepository(User).create({
        id: randomUUID(),
        name: 'Notified User',
        email: `notified-${randomUUID()}@example.com`,
        emailVerified: true,
        active: true,
      }),
    );
    userId = user.id;
    await dataSource.getRepository(Member).save(
      dataSource.getRepository(Member).create({
        id: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
        role: OrganizationRole.INITIATOR,
        createdAt: new Date(),
      }),
    );
    await dataSource.getRepository(Session).save(
      dataSource.getRepository(Session).create({
        id: randomUUID(),
        token: TOKEN,
        userId: user.id,
        activeOrganizationId: organization.id,
        expiresAt: new Date(Date.now() + 60_000),
        updatedAt: new Date(),
      }),
    );
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('dispatches an immediate notification once and suppresses duplicates', async () => {
    const first = await notifications.create({
      type: NotificationEventType.FINDING_CREATED,
      recipientUserIds: [userId],
      channels: [NotificationChannel.IN_APP],
      dedupeKey: 'finding-created:1',
      templateData: { findingNumber: 'HSE-1', description: 'Missing guard' },
    });
    immediateId = first.id;

    const duplicate = await notifications.create({
      type: NotificationEventType.FINDING_CREATED,
      recipientUserIds: [userId],
      channels: [NotificationChannel.IN_APP],
      dedupeKey: 'finding-created:1',
      templateData: { findingNumber: 'HSE-1', description: 'Missing guard' },
    });

    expect(duplicate.id).toBe(first.id);
    const stored = await dataSource
      .getRepository(NotificationEntity)
      .findOneByOrFail({ id: first.id });
    expect(stored.dispatchedAt).toBeInstanceOf(Date);

    const deliveries = await dataSource
      .getRepository(NotificationDeliveryEntity)
      .find({ where: { userId } });
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].status).toBe(NotificationDeliveryStatus.SENT);
  });

  it('defers a programmed reminder and queues a worker job', async () => {
    const runAt = new Date(Date.now() + 60 * 60 * 1000);
    const scheduled = await notifications.create({
      type: NotificationEventType.INT_REMINDER_4H,
      recipientUserIds: [userId],
      channels: [NotificationChannel.IN_APP],
      dedupeKey: 'int-reminder-4h:1',
      scheduledFor: runAt,
      templateData: { findingNumber: 'HSE-1' },
    });
    scheduledId = scheduled.id;

    const stored = await dataSource
      .getRepository(NotificationEntity)
      .findOneByOrFail({ id: scheduled.id });
    expect(stored.dispatchedAt).toBeNull();
    expect(stored.scheduledFor?.getTime()).toBe(runAt.getTime());

    const jobs = (await dataSource.query(
      'SELECT key, run_at FROM graphile_worker.jobs WHERE key = $1',
      ['int-reminder-4h:1'],
    )) as Array<{ key: string; run_at: Date }>;
    expect(jobs).toHaveLength(1);
    expect(new Date(jobs[0].run_at).getTime()).toBe(runAt.getTime());
  });

  it('lists current notifications with an unread count', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);

    expect(response.body.result.unread).toBe(1);
    expect(response.body.result.data).toHaveLength(1);
    expect(response.body.result.data[0].notification.id).toBe(immediateId);
  });

  it('marks one notification as read for the signed-in user', async () => {
    const recipient = await dataSource
      .getRepository(NotificationRecipientEntity)
      .findOneByOrFail({ notificationId: immediateId, userId });

    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${recipient.id}/read`)
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);

    const updated = await dataSource
      .getRepository(NotificationRecipientEntity)
      .findOneByOrFail({ id: recipient.id });
    expect(updated.isRead).toBe(true);
    expect(updated.readAt).toBeInstanceOf(Date);

    const scheduledRecipient = await dataSource
      .getRepository(NotificationRecipientEntity)
      .findOneBy({ notificationId: scheduledId, userId });
    expect(scheduledRecipient).toBeNull();
  });

  it('adds a programmed reminder to the inbox when it dispatches', async () => {
    const result = await notifications.dispatch(scheduledId);
    expect(result).toEqual({ skipped: false, retryable: false });

    const recipient = await dataSource
      .getRepository(NotificationRecipientEntity)
      .findOneByOrFail({ notificationId: scheduledId, userId });
    expect(recipient.isRead).toBe(false);

    const delivery = await dataSource
      .getRepository(NotificationDeliveryEntity)
      .findOneByOrFail({ recipientId: recipient.id });
    expect(delivery.status).toBe(NotificationDeliveryStatus.SENT);

    const list = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);
    expect(list.body.result.data).toHaveLength(2);
    expect(list.body.result.unread).toBe(1);
  });

  it('rejects an unknown notification and marks the rest read', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${randomUUID()}/read`)
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);

    const unread = await request(app.getHttpServer())
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);
    expect(unread.body.result.unread).toBe(0);
  });

  it('registers and removes a device token', async () => {
    const token = `fcm-token-${randomUUID()}`;
    await request(app.getHttpServer())
      .post('/api/v1/notifications/device-tokens')
      .set('Authorization', `Bearer ${TOKEN}`)
      .send({ token, platform: 'WEB' })
      .expect(200);

    const registered = await dataSource.query(
      'SELECT user_id, active FROM device_token WHERE token = $1',
      [token],
    );
    expect(registered).toHaveLength(1);
    expect(registered[0].user_id).toBe(userId);
    expect(registered[0].active).toBe(true);

    await request(app.getHttpServer())
      .delete(`/api/v1/notifications/device-tokens/${token}`)
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);

    const removed = await dataSource.query(
      'SELECT id FROM device_token WHERE token = $1',
      [token],
    );
    expect(removed).toHaveLength(0);
  });
});
