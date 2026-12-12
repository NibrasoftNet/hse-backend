import { ConfigService } from '@nestjs/config';
import { S3Disk, type StorageModuleOptions } from '@nestjs/storage';

/**
 * Name of the disk that holds every HSE file.
 *
 * The platform stores on S3-compatible object storage only (AWS S3, RustFS or MinIO);
 * there is no local-disk driver.
 */
export const HSE_STORAGE_DISK = 'files';

/**
 * Builds the storage disks from configuration.
 *
 * One private S3 disk holds the evidence; downloads are handed out as short-lived
 * signed URLs, never as public object URLs.
 */
export function createStorageOptions(config: ConfigService): StorageModuleOptions {
  const accessKeyId = config.get<string>('file.accessKeyId');
  const secretAccessKey = config.get<string>('file.secretAccessKey');

  return {
    default: HSE_STORAGE_DISK,
    disks: {
      [HSE_STORAGE_DISK]: new S3Disk({
        bucket: config.getOrThrow<string>('file.awsDefaultS3Bucket'),
        region: config.getOrThrow<string>('file.awsS3Region'),
        endpoint: config.get<string>('file.awsS3Endpoint'),
        // RustFS and MinIO serve buckets as a path, not as a host name.
        forcePathStyle: true,
        ...(accessKeyId && secretAccessKey
          ? { credentials: { accessKeyId, secretAccessKey } }
          : {}),
      }),
    },
  };
}
