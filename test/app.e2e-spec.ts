import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { VersioningType } from '@nestjs/common';
import { NodeAdapter } from '@nestjs/platform-node';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/utils/exceptions/http-exception.filter.js';
import { ResponseInterceptor } from '../src/utils/interceptors/response.interceptor.js';
import { WinstonLoggerService } from '../src/logger/winston-logger.service.js';

describe('API smoke (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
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
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('reports database and object-storage readiness', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.body).toMatchObject({
      status: true,
      statusCode: 200,
      result: {
        status: 'ok',
        details: {
          postgres: { status: 'up' },
          rustfs: { status: 'up' },
        },
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });

  it('exposes the documented public smoke endpoint', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/rbac/public')
      .expect(200);

    expect(response.body).toMatchObject({ status: true, statusCode: 200 });
  });

  it('rejects anonymous access to protected application resources', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .expect(401);

    expect(response.body).toMatchObject({ status: false, statusCode: 401 });
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });

  it('rejects anonymous access to user administration', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .expect(401);

    expect(response.body).toMatchObject({ status: false, statusCode: 401 });
  });

  it('rejects public email registration', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .send({
        name: 'Public User',
        email: 'public-registration@example.com',
        password: 'not-a-real-password',
      })
      .expect(403);

    expect(response.body).toMatchObject({ status: false, statusCode: 403 });
    expect(JSON.stringify(response.body)).toContain('valid invitation');
  });
});
