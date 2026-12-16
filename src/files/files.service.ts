import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { AllConfigType } from '../config/config.type.js';
import { FileEntity } from './entities/file.entity.js';
import {
  DataSource,
  DeleteResult,
  FindOptionsWhere,
  Repository,
} from 'typeorm';
import { NullableType } from '../utils/types/nullable.type.js';
import { PresignedUrlResponseDto } from './dto/presign-url-response.dto.js';
import { WinstonLoggerService } from '../logger/winston-logger.service.js';
import { FileDto } from './dto/file.dto.js';
import { paginate, Paginated, PaginateQuery } from 'nestjs-paginate';
import { filePaginationConfig } from './config/files-pagination.config.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { AwsS3Service } from '@/utils/aws-s3/aws-s3.service.js';
import {
  InjectDisk,
  type StorageDisk,
  type StoredUpload,
} from '@nestjs/storage';
import { HSE_STORAGE_DISK } from './config/storage.config.js';

/** How long a download link stays valid. */
export const FILE_DOWNLOAD_URL_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class FilesService {
  constructor(
    @InjectRepository(FileEntity)
    private readonly fileRepository: Repository<FileEntity>,
    private readonly dataSource: DataSource,
    private readonly logger: WinstonLoggerService,
    private readonly awsS3Service: AwsS3Service,
    @InjectDisk(HSE_STORAGE_DISK)
    private readonly disk: StorageDisk,
    private readonly configService: ConfigService<AllConfigType>,
  ) {}

  async findAllPaginated(
    query: PaginateQuery,
    context: RequestAccessContext,
  ): Promise<Paginated<FileEntity>> {
    return await paginate<FileEntity>(query, this.fileRepository, {
      ...filePaginationConfig,
      where: { organizationId: context.organizationId },
    });
  }

  async findOne(
    fields: FindOptionsWhere<FileEntity>,
    context: RequestAccessContext,
  ): Promise<NullableType<FileEntity>> {
    const file = await this.fileRepository.findOne({ where: fields });
    if (file) {
      this.assertFileAccess(file, context);
    }
    return file;
  }

  async findOneOrFail(
    fields: FindOptionsWhere<FileEntity>,
    context: RequestAccessContext,
  ): Promise<FileEntity> {
    const file = await this.fileRepository.findOneOrFail({ where: fields });
    this.assertFileAccess(file, context);
    return file;
  }

  /**
   * Records an upload that the storage engine has already stored.
   *
   * The bytes are stored before the route handler runs; authenticated uploads are
   * associated with their owner, while anonymous uploads remain unassigned.
   */
  async uploadFile(
    upload: StoredUpload | undefined,
    context?: RequestAccessContext,
  ): Promise<FileEntity> {
    this.assertFile(upload);

    return this.fileRepository.save(
      this.fileRepository.create({
        mimeType: upload.contentType,
        path: this.getObjectUrl(upload.key),
        organizationId: context?.organizationId ?? null,
        uploadedById: context?.userId ?? null,
        originalName: upload.originalname,
        size: upload.size,
      }),
    );
  }

  async uploadMultipleFiles(
    uploads: Array<StoredUpload> | undefined,
    context: RequestAccessContext,
  ): Promise<FileEntity[]> {
    if (!uploads || uploads.length === 0) {
      throw this.fileError(
        'No files were provided for upload',
        HttpStatus.PRECONDITION_FAILED,
      );
    }

    return await this.handleMultipleFilesUpload(uploads, context);
  }

  /**
   * Replaces the file behind a record with a newly stored upload.
   *
   * The row keeps its identity, tenant and uploader; only the stored object and the
   * file metadata change.
   */
  async updateFile(
    id: string,
    upload: StoredUpload | undefined,
    context: RequestAccessContext,
  ): Promise<FileEntity> {
    this.assertFile(upload);

    const fileToUpdate = await this.findOneOrFail({ id }, context);
    const previousKey = fileToUpdate.path;

    fileToUpdate.mimeType = upload.contentType;
    fileToUpdate.path = this.getObjectUrl(upload.key);
    fileToUpdate.originalName = upload.originalname;
    fileToUpdate.size = upload.size;

    const saved = await this.fileRepository.save(fileToUpdate);
    await this.deleteStoredObject(previousKey);
    return saved;
  }

  async deleteMultipleFiles(
    files: FileDto[],
    context: RequestAccessContext,
  ): Promise<void> {
    for (const file of files) {
      await this.deleteFile(file.id, context);
    }
  }

  /**
   * Delete file from storage and database
   * @returns {Promise<DeleteResult>} success deletion of the file
   * @param id
   * @param context
   */
  async deleteFile(
    id: string,
    context: RequestAccessContext,
  ): Promise<DeleteResult> {
    const fileToDelete = await this.findOneOrFail({ id }, context);
    const fileKey = fileToDelete.path;

    const result = await this.fileRepository.delete(fileToDelete.id);
    await this.deleteStoredObject(fileKey);
    return result;
  }

  /**
   * A short-lived link that downloads the file without another access check.
   *
   * The caller is authorized before the link is issued; the link itself carries its
   * own permission and expires.
   */
  async getDownloadUrl(
    file: FileEntity,
    expiresInMs: number = FILE_DOWNLOAD_URL_TTL_MS,
  ): Promise<{ url: string; expiresIn: number }> {
    const url = await this.disk.signedUrl(this.getObjectKey(file.path), {
      expiresIn: expiresInMs,
    });

    return { url, expiresIn: Math.floor(expiresInMs / 1000) };
  }

  async createFileFromUrl(
    url: string,
    context: RequestAccessContext,
  ): Promise<FileEntity> {
    const existingFile = await this.findOne({ path: url }, context);

    if (existingFile) {
      throw this.fileError(
        'A file with this URL already exists',
        HttpStatus.PRECONDITION_FAILED,
      );
    }

    const file = this.fileRepository.create({
      path: url,
      organizationId: context.organizationId,
      uploadedById: context.userId,
    });
    return await this.fileRepository.save(file);
  }

  async getPresignedUrl(type: string): Promise<PresignedUrlResponseDto> {
    this.logger.info('get-presigned-Url', {
      description: 'get presigned Url',
      class: FilesService.name,
      function: 'getPresignedUrl',
    });

    return await this.awsS3Service.generatePresignedUrl(type);
  }

  private async handleMultipleFilesUpload(
    uploads: Array<StoredUpload>,
    context: RequestAccessContext,
  ): Promise<FileEntity[]> {
    return await this.dataSource.transaction(async (manager) => {
      return await Promise.all(
        uploads.map(async (upload) => {
          return await manager.save(
            this.fileRepository.create({
              mimeType: upload.contentType,
              path: this.getObjectUrl(upload.key),
              organizationId: context.organizationId,
              uploadedById: context.userId,
              originalName: upload.originalname,
              size: upload.size,
            }),
          );
        }),
      );
    });
  }

  /**
   * Removes the stored object.
   *
   * A file that is already gone from the bucket is not an error: the row is the
   * record of the file, and it is gone either way.
   */
  private async deleteStoredObject(key: string): Promise<void> {
    if (!key) {
      return;
    }

    try {
      await this.disk.delete(this.getObjectKey(key));
    } catch (error: unknown) {
      this.logger.warn(
        `Could not delete the stored object ${key}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private assertFileAccess(
    file: FileEntity,
    context: RequestAccessContext,
  ): void {
    if (file.organizationId !== context.organizationId) {
      throw new ForbiddenException('You do not have access to this file.');
    }
  }

  private getObjectUrl(key: string): string {
    const endpoint = this.getStorageEndpoint();
    const bucket = this.configService.getOrThrow('file.awsDefaultS3Bucket', {
      infer: true,
    });
    const endpointPath = endpoint.pathname.replace(/\/+$/, '');
    const objectPath = [bucket, ...key.split('/')]
      .map((segment) => encodeURIComponent(segment))
      .join('/');

    return `${endpoint.origin}${endpointPath}/${objectPath}`;
  }

  private getObjectKey(path: string): string {
    let objectUrl: URL;
    try {
      objectUrl = new URL(path);
    } catch {
      return path;
    }

    const endpoint = this.getStorageEndpoint();
    if (objectUrl.origin !== endpoint.origin) {
      return path;
    }

    const bucket = this.configService.getOrThrow('file.awsDefaultS3Bucket', {
      infer: true,
    });
    const endpointPath = endpoint.pathname.replace(/\/+$/, '');
    const objectPrefix = `${endpointPath}/${encodeURIComponent(bucket)}/`;
    if (!objectUrl.pathname.startsWith(objectPrefix)) {
      return path;
    }

    return objectUrl.pathname
      .slice(objectPrefix.length)
      .split('/')
      .map((segment) => decodeURIComponent(segment))
      .join('/');
  }

  private getStorageEndpoint(): URL {
    const endpoint = new URL(
      this.configService.getOrThrow('file.awsS3Endpoint', { infer: true }),
    );
    if (
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash
    ) {
      throw new Error(
        'AWS_S3_ENDPOINT must not include credentials, a query, or a fragment.',
      );
    }

    return endpoint;
  }

  private assertFile(
    file: StoredUpload | undefined,
  ): asserts file is StoredUpload {
    if (!file) {
      throw this.fileError(
        'File upload failed',
        HttpStatus.PRECONDITION_FAILED,
      );
    }
  }

  private fileError(message: string, status: HttpStatus): HttpException {
    return new HttpException(
      {
        status,
        errors: {
          file: message,
        },
      },
      status,
    );
  }
}
