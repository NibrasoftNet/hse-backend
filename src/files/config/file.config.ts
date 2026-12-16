import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsOptional, IsString, IsUrl } from 'class-validator';
import { FileConfig } from './file-config.type.js';
import validateConfig from '../../utils/validate-config.js';

class EnvironmentVariablesValidator {
  @IsString()
  ACCESS_KEY_ID: string;

  @IsString()
  SECRET_ACCESS_KEY: string;

  @IsString()
  @IsNotEmpty()
  AWS_DEFAULT_S3_BUCKET: string;

  @IsString()
  @IsOptional()
  AWS_DEFAULT_S3_URL: string;

  @IsString()
  AWS_S3_REGION: string;

  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  AWS_S3_ENDPOINT: string;
}

export default registerAs<FileConfig>('file', () => {
  validateConfig(process.env, EnvironmentVariablesValidator);
  return {
    accessKeyId: process.env.ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey:
      process.env.SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY,
    awsDefaultS3Bucket: process.env.AWS_DEFAULT_S3_BUCKET!,
    awsDefaultS3Url: process.env.AWS_DEFAULT_S3_URL,
    awsS3Region: process.env.AWS_S3_REGION!,
    awsS3Endpoint: process.env.AWS_S3_ENDPOINT!,
    maxFileSize: 5242880,
  };
});
