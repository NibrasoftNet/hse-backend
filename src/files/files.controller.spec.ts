import type { Mapper } from '@automapper/core';
import type { StoredUpload } from '@nestjs/storage';
import { describe, expect, it, vi } from 'vitest';
import type { AccessContextService } from '../access/access-context.service.js';
import type { FileEntity } from './entities/file.entity.js';
import { FilesController } from './files.controller.js';
import type { FilesService } from './files.service.js';

describe('FilesController', () => {
  it('uploads without requiring a session for the anonymous upload route', async () => {
    const upload = {
      key: 'evidence/test.jpg',
      contentType: 'image/jpeg',
      originalname: 'test.jpg',
      size: 12,
    } as StoredUpload;
    const file = { id: 'file-id' } as FileEntity;
    const uploadFile = vi.fn().mockResolvedValue(file);
    const fromSession = vi.fn();
    const filesService = {
      uploadFile,
    } as unknown as FilesService;
    const accessContext = {
      fromSession,
    } as unknown as AccessContextService;
    const controller = new FilesController(
      filesService,
      {} as Mapper,
      accessContext,
    );

    await expect(controller.uploadFile(upload, undefined)).resolves.toBe(file);

    expect(fromSession).not.toHaveBeenCalled();
    expect(uploadFile).toHaveBeenCalledWith(upload, undefined);
  });
});
