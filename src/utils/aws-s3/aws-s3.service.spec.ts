import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AwsS3Service } from './aws-s3.service.js';

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(),
}));

type Send = ReturnType<typeof vi.fn>;

function createService() {
  const send: Send = vi.fn();
  const client = { send } as unknown as S3Client;
  const service = new AwsS3Service({ client, bucket: 'hse-bucket' });
  return { send, service };
}

describe('AwsS3Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the existing RustFS bucket without creating it', async () => {
    const { send, service } = createService();
    send.mockResolvedValue({ $metadata: { httpStatusCode: 200 } });

    await service.onModuleInit();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadBucketCommand);
  });

  it('creates the bucket only when RustFS reports that it is absent', async () => {
    const { send, service } = createService();
    send
      .mockRejectedValueOnce({ name: 'NotFound' })
      .mockResolvedValueOnce({ $metadata: { httpStatusCode: 200 } });

    await service.onModuleInit();

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('does not hide bucket permission failures', async () => {
    const { send, service } = createService();
    const error = { $metadata: { httpStatusCode: 403 } };
    send.mockRejectedValue(error);

    await expect(service.onModuleInit()).rejects.toBe(error);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('uploads private objects without an AWS public ACL', async () => {
    const { send, service } = createService();
    send.mockResolvedValue({ $metadata: { httpStatusCode: 200 } });

    await expect(
      service.uploadToS3Bucket(
        'findings/file.pdf',
        Buffer.from('pdf'),
        'application/pdf',
      ),
    ).resolves.toBe(true);

    const command = send.mock.calls[0][0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toEqual({
      Bucket: 'hse-bucket',
      Key: 'findings/file.pdf',
      Body: Buffer.from('pdf'),
      ContentType: 'application/pdf',
    });
    expect(command.input).not.toHaveProperty('ACL');
  });

  it('deletes objects using only fields supported by RustFS', async () => {
    const { send, service } = createService();
    send.mockResolvedValue({ $metadata: { httpStatusCode: 204 } });

    await expect(service.deleteFromS3Bucket('findings/file.pdf')).resolves.toBe(
      true,
    );

    const command = send.mock.calls[0][0] as DeleteObjectCommand;
    expect(command.input).toEqual({
      Bucket: 'hse-bucket',
      Key: 'findings/file.pdf',
    });
  });

  it('removes the path-style bucket prefix when reading by URL', async () => {
    const { send, service } = createService();
    send.mockResolvedValue({
      Body: {
        transformToByteArray: vi
          .fn()
          .mockResolvedValue(new TextEncoder().encode('hello')),
      },
    });

    await expect(
      service.getFileFromBucketByUrl(
        'https://rustfs.example.com/hse-bucket/findings/report%20one.pdf?X-Amz-Signature=signed',
      ),
    ).resolves.toBe(Buffer.from('hello').toString('base64'));

    const command = send.mock.calls[0][0] as GetObjectCommand;
    expect(command.input.Key).toBe('findings/report one.pdf');
  });

  it('returns false only for missing objects and not for permission errors', async () => {
    const { send, service } = createService();
    send.mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 } });

    await expect(
      service.checkIfFileExistsInS3(
        'https://rustfs.example.com/hse-bucket/missing.pdf',
      ),
    ).resolves.toBe(false);

    send.mockRejectedValueOnce({ $metadata: { httpStatusCode: 403 } });
    await expect(
      service.checkIfFileExistsInS3(
        'https://rustfs.example.com/hse-bucket/private.pdf',
      ),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('creates a presigned upload with the caller content type and safe extension', async () => {
    const { send, service } = createService();
    vi.mocked(getSignedUrl).mockResolvedValue('https://signed.example.com');

    const result = await service.generatePresignedUrl(
      '.PDF',
      'application/pdf',
      600,
    );

    expect(result.fileName).toMatch(/^[a-z0-9]+\.pdf$/);
    expect(result.presignedUrl).toBe('https://signed.example.com');
    const command = vi.mocked(getSignedUrl).mock
      .calls[0][1] as PutObjectCommand;
    expect(command.input.ContentType).toBe('application/pdf');
    expect(command.input).not.toHaveProperty('ACL');
    expect(vi.mocked(getSignedUrl).mock.calls[0][2]).toEqual({
      expiresIn: 600,
    });
    expect(send).not.toHaveBeenCalled();
  });
});
