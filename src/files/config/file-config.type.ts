export type FileConfig = {
  accessKeyId?: string;
  secretAccessKey?: string;
  /** Bucket that holds every HSE file (evidence, reports, exports). */
  awsDefaultS3Bucket: string;
  /** Optional public base URL in front of the bucket, when one exists. */
  awsDefaultS3Url?: string;
  awsS3Region: string;
  awsS3Endpoint: string;
  maxFileSize: number;
};
