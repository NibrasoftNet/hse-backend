import type { StorageDisk, StoredUpload } from '@nestjs/storage';
import type { DataSource, Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import type { RequestAccessContext } from '../access/access-context.service.js';
import type { WinstonLoggerService } from '../logger/winston-logger.service.js';
import type { AwsS3Service } from '../utils/aws-s3/aws-s3.service.js';
import { FileEntity } from './entities/file.entity.js';
import { FilesService } from './files.service.js';

function createFilesService() {
  const createFile = vi.fn((file) => file);
  const fileRepository = {
    create: createFile,
    save: vi.fn(async (file) => file),
  } as unknown as Repository<FileEntity>;
  const service = new FilesService(
    fileRepository,
    {} as DataSource,
    {} as WinstonLoggerService,
    {} as AwsS3Service,
    {} as StorageDisk,
  );

  return { createFile, service };
}

describe('FilesService', () => {
  it('stores anonymous uploads without user or organization ownership', async () => {
    const { createFile, service } = createFilesService();
    const upload = {
      key: 'evidence/test.jpg',
      contentType: 'image/jpeg',
      originalname: 'test.jpg',
      size: 12,
    } as StoredUpload;

    await service.uploadFile(upload);

    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: upload.key,
        organizationId: null,
        uploadedById: null,
      }),
    );
  });

  it('keeps authenticated uploads associated with their user and organization', async () => {
    const { createFile, service } = createFilesService();
    const upload = {
      key: 'evidence/test.jpg',
      contentType: 'image/jpeg',
      originalname: 'test.jpg',
      size: 12,
    } as StoredUpload;
    const context = {
      userId: 'user-id',
      organizationId: 'organization-id',
    } as RequestAccessContext;

    await service.uploadFile(upload, context);

    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: context.organizationId,
        uploadedById: context.userId,
      }),
    );
  });
});
