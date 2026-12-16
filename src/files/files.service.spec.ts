import { ConfigService } from '@nestjs/config';
import type { StorageDisk, StoredUpload } from '@nestjs/storage';
import type { DataSource, Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import type { RequestAccessContext } from '../access/access-context.service.js';
import type { AllConfigType } from '../config/config.type.js';
import type { WinstonLoggerService } from '../logger/winston-logger.service.js';
import type { AwsS3Service } from '../utils/aws-s3/aws-s3.service.js';
import { FileEntity } from './entities/file.entity.js';
import { FilesService } from './files.service.js';

function createFilesService() {
  const createFile = vi.fn((file) => file);
  const findOneOrFail = vi.fn();
  const deleteFile = vi.fn().mockResolvedValue({ affected: 1 });
  const saveMany = vi.fn(async (file) => file);
  const transaction = vi.fn(
    async (
      callback: (manager: { save: typeof saveMany }) => Promise<FileEntity[]>,
    ) => callback({ save: saveMany }),
  );
  const fileRepository = {
    create: createFile,
    save: vi.fn(async (file) => file),
    findOneOrFail,
    delete: deleteFile,
  } as unknown as Repository<FileEntity>;
  const signedUrl = vi.fn().mockResolvedValue('https://signed.example/object');
  const deleteObject = vi.fn().mockResolvedValue(undefined);
  const disk = {
    signedUrl,
    delete: deleteObject,
  } as unknown as StorageDisk;
  const configService = {
    getOrThrow: (key: string) => {
      if (key === 'file.awsS3Endpoint') {
        return 'https://storage-api.nibrasoft.com';
      }

      if (key === 'file.awsDefaultS3Bucket') {
        return 'hse-bucket';
      }

      throw new Error(`Unexpected config key: ${key}`);
    },
  } as unknown as ConfigService<AllConfigType>;
  const service = new FilesService(
    fileRepository,
    { transaction } as unknown as DataSource,
    {} as WinstonLoggerService,
    {} as AwsS3Service,
    disk,
    configService,
  );

  return {
    createFile,
    deleteFile,
    deleteObject,
    findOneOrFail,
    saveMany,
    service,
    signedUrl,
  };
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
        path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/test.jpg',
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
        path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/test.jpg',
        organizationId: context.organizationId,
        uploadedById: context.userId,
      }),
    );
  });

  it('uses the object key when creating a signed URL from the stored full URL', async () => {
    const { service, signedUrl } = createFilesService();

    await service.getDownloadUrl({
      path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/test.jpg',
    } as FileEntity);

    expect(signedUrl).toHaveBeenCalledWith('evidence/test.jpg', {
      expiresIn: expect.any(Number),
    });
  });

  it('uses the object key when deleting a record stored with a full URL', async () => {
    const { service, findOneOrFail, deleteObject } = createFilesService();
    const context = {
      userId: 'user-id',
      organizationId: 'organization-id',
    } as RequestAccessContext;
    findOneOrFail.mockResolvedValue({
      id: 'file-id',
      path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/test.jpg',
      organizationId: context.organizationId,
    });

    await service.deleteFile('file-id', context);

    expect(deleteObject).toHaveBeenCalledWith('evidence/test.jpg');
  });

  it('stores batch uploads as full object URLs', async () => {
    const { service, createFile, saveMany } = createFilesService();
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

    await service.uploadMultipleFiles([upload], context);

    expect(createFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/test.jpg',
      }),
    );
    expect(saveMany).toHaveBeenCalledOnce();
  });

  it('stores replacement uploads as full URLs and deletes the previous object by key', async () => {
    const { service, findOneOrFail, deleteObject } = createFilesService();
    const context = {
      userId: 'user-id',
      organizationId: 'organization-id',
    } as RequestAccessContext;
    findOneOrFail.mockResolvedValue({
      id: 'file-id',
      path: 'https://storage-api.nibrasoft.com/hse-bucket/evidence/old.jpg',
      organizationId: context.organizationId,
    });

    const updated = await service.updateFile(
      'file-id',
      {
        key: 'evidence/new.jpg',
        contentType: 'image/jpeg',
        originalname: 'new.jpg',
        size: 12,
      } as StoredUpload,
      context,
    );

    expect(updated.path).toBe(
      'https://storage-api.nibrasoft.com/hse-bucket/evidence/new.jpg',
    );
    expect(deleteObject).toHaveBeenCalledWith('evidence/old.jpg');
  });
});
