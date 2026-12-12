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
import { ProjectEntity } from '../src/projects/entities/project.entity.js';
import { FileEntity } from '../src/files/entities/file.entity.js';
import { AuditEventEntity } from '../src/admin/entities/audit-event.entity.js';
import { HttpExceptionFilter } from '../src/utils/exceptions/http-exception.filter.js';
import { ResponseInterceptor } from '../src/utils/interceptors/response.interceptor.js';
import { WinstonLoggerService } from '../src/logger/winston-logger.service.js';

const TOKEN = randomUUID();

describe('Organization access scopes (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let otherProjectId: string;
  let otherFileId: string;

  beforeAll(async () => {
    process.env.DATABASE_NAME = 'hse_access_test';
    process.env.DATABASE_SYNCHRONIZE = 'false';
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

    const organizationRepository = dataSource.getRepository(Organization);
    const ownOrganization = await organizationRepository.save(
      organizationRepository.create({
        id: randomUUID(),
        name: 'Own Organization',
        slug: `own-${randomUUID()}`,
        type: OrganizationType.CLIENT,
        createdAt: new Date(),
      }),
    );
    const otherOrganization = await organizationRepository.save(
      organizationRepository.create({
        id: randomUUID(),
        name: 'Other Organization',
        slug: `other-${randomUUID()}`,
        type: OrganizationType.CONTRACTOR,
        createdAt: new Date(),
      }),
    );
    const unrelatedOrganization = await organizationRepository.save(
      organizationRepository.create({
        id: randomUUID(),
        name: 'Unrelated Organization',
        slug: `unrelated-${randomUUID()}`,
        type: OrganizationType.CLIENT,
        createdAt: new Date(),
      }),
    );
    const user = await dataSource.getRepository(User).save(
      dataSource.getRepository(User).create({
        id: randomUUID(),
        name: 'Scoped User',
        email: `scoped-${randomUUID()}@example.com`,
        emailVerified: true,
        active: true,
      }),
    );
    await dataSource.getRepository(Member).save(
      dataSource.getRepository(Member).create({
        id: randomUUID(),
        organizationId: ownOrganization.id,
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
        activeOrganizationId: ownOrganization.id,
        expiresAt: new Date(Date.now() + 60_000),
        updatedAt: new Date(),
      }),
    );

    const projectRepository = dataSource.getRepository(ProjectEntity);
    await projectRepository.save(
      projectRepository.create({
        name: 'Own Project',
        clientId: ownOrganization.id,
        contractorId: otherOrganization.id,
      }),
    );
    const otherProject = await projectRepository.save(
      projectRepository.create({
        name: 'Other Project',
        clientId: unrelatedOrganization.id,
        contractorId: otherOrganization.id,
      }),
    );
    otherProjectId = otherProject.id;

    const file = await dataSource.getRepository(FileEntity).save(
      dataSource.getRepository(FileEntity).create({
        path: 'https://rustfs.example.com/hse-bucket/other.pdf',
        mimeType: 'application/pdf',
        organizationId: otherOrganization.id,
        uploadedById: user.id,
      }),
    );
    otherFileId = file.id;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('lists only projects related to the active organization', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(200);

    expect(response.body.result).toHaveLength(1);
    expect(response.body.result[0].name).toBe('Own Project');
  });

  it('rejects a project outside the active organization and audits the denial', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${otherProjectId}`)
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(403);

    const audits = await dataSource.getRepository(AuditEventEntity).find({
      where: { action: 'access.denied', resourceId: otherProjectId },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0].endpoint).toBe(`/api/v1/projects/${otherProjectId}`);
  });

  it('rejects a file outside the active organization and audits the denial', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/files/${otherFileId}`)
      .set('Authorization', `Bearer ${TOKEN}`)
      .expect(403);

    const audits = await dataSource.getRepository(AuditEventEntity).find({
      where: { action: 'access.denied', resourceId: otherFileId },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0].endpoint).toBe(`/api/v1/files/${otherFileId}`);
  });

  it('rejects generic project administration within the MVP boundary', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${TOKEN}`)
      .send({ name: 'Not Allowed' })
      .expect(403);
  });
});
