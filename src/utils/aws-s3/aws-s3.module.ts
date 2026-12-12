import { Module, Global } from '@nestjs/common';
import { AwsS3Provider } from './aws-s3.provider.js';
import { AwsS3Service } from './aws-s3.service.js';

@Global()
@Module({
  providers: [AwsS3Provider, AwsS3Service],
  exports: [AwsS3Service],
})
export class AwsS3Module {}
