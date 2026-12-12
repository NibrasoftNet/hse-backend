import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomStringGenerator } from '@nestjs/common/utils/random-string-generator.util';
import { PresignedUrlResponseDto } from '@/files/dto/presign-url-response.dto.js';

type S3Provider = {
  client: S3Client;
  bucket: string;
};

type S3Error = {
  name?: string;
  $metadata?: {
    httpStatusCode?: number;
  };
};

@Injectable()
export class AwsS3Service implements OnModuleInit {
  private readonly s3Client: S3Client;
  private readonly bucket: string;

  constructor(@Inject('S3Client') s3Provider: S3Provider) {
    this.s3Client = s3Provider.client;
    this.bucket = s3Provider.bucket;
  }

  async onModuleInit(): Promise<void> {
    await this.ensureBucketExists();
  }

  private async ensureBucketExists(): Promise<void> {
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return;
    } catch (error: unknown) {
      if (!this.isError(error, 404, ['NotFound', 'NoSuchBucket'])) {
        throw error;
      }
    }

    try {
      await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucket }));
    } catch (error: unknown) {
      // A store that runs in another region refuses the creation; the bucket may still
      // be there, so it is checked before the failure is passed on.
      const reachable = await this.bucketExists();
      if (!reachable) {
        throw error;
      }
    }
  }

  private async bucketExists(): Promise<boolean> {
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return true;
    } catch {
      return false;
    }
  }

  private isError(
    error: unknown,
    statusCode: number,
    names: string[] = [],
  ): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const s3Error = error as S3Error;
    return (
      s3Error.$metadata?.httpStatusCode === statusCode ||
      (s3Error.name !== undefined && names.includes(s3Error.name))
    );
  }

  private extractKeyFromUrl(url: string): string {
    const parsedUrl = new URL(url);
    const path = decodeURIComponent(parsedUrl.pathname).replace(/^\/+/, '');
    const bucketPrefix = `${this.bucket}/`;
    const key = path.startsWith(bucketPrefix)
      ? path.slice(bucketPrefix.length)
      : path;

    if (!key || key === this.bucket) {
      throw new BadRequestException(
        'The S3 URL does not contain an object key',
      );
    }

    return key;
  }

  async getFileFromBucketByUrl(url: string): Promise<string> {
    return this.getFileFromBucket(this.extractKeyFromUrl(url));
  }

  async getFileFromBucket(key: string): Promise<string> {
    const response = await this.s3Client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );

    if (!response.Body) {
      throw new HttpException(
        { errors: { s3: 'The requested object has no content' } },
        HttpStatus.EXPECTATION_FAILED,
      );
    }

    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes).toString('base64');
  }

  async uploadToS3Bucket(
    key: string,
    body: Buffer | Uint8Array | Blob | string,
    contentType: string,
  ): Promise<boolean> {
    const response = await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );

    if (response.$metadata.httpStatusCode !== HttpStatus.OK) {
      throw new HttpException(
        { errors: { s3: 'Failed to upload the object to S3' } },
        HttpStatus.EXPECTATION_FAILED,
      );
    }

    return true;
  }

  async deleteFromS3Bucket(key: string): Promise<boolean> {
    const response = await this.s3Client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const statusCode = response.$metadata.httpStatusCode;

    if (statusCode !== HttpStatus.NO_CONTENT && statusCode !== HttpStatus.OK) {
      throw new HttpException(
        { errors: { s3: 'Failed to delete the object from S3' } },
        HttpStatus.EXPECTATION_FAILED,
      );
    }

    return true;
  }

  async checkIfFileExistsInS3(url: string): Promise<boolean> {
    try {
      const response = await this.s3Client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: this.extractKeyFromUrl(url),
        }),
      );
      return response.$metadata.httpStatusCode === HttpStatus.OK;
    } catch (error: unknown) {
      if (this.isError(error, 404, ['NotFound', 'NoSuchKey'])) {
        return false;
      }

      throw new HttpException(
        {
          status: HttpStatus.PRECONDITION_FAILED,
          errors: { s3: 'Failed to check whether the S3 object exists' },
        },
        HttpStatus.PRECONDITION_FAILED,
      );
    }
  }

  async generatePresignedUrl(
    type: string,
    contentType = 'application/octet-stream',
    expiresIn = 3600,
  ): Promise<PresignedUrlResponseDto> {
    const extension = this.normalizeExtension(type);
    const fileName = `${randomStringGenerator()}.${extension}`;
    const command = new PutObjectCommand({
      Key: fileName,
      Bucket: this.bucket,
      ContentType: contentType,
    });
    const presignedUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn,
    });

    return new PresignedUrlResponseDto({ presignedUrl, fileName });
  }

  private normalizeExtension(type: string): string {
    const extension = type.trim().replace(/^\.+/, '').toLowerCase();
    return /^[a-z0-9]{1,10}$/.test(extension) ? extension : 'bin';
  }
}
