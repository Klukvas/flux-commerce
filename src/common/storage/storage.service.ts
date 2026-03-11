import { Injectable, Logger } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  type PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppConfigService } from '../config/config.service.js';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: AppConfigService) {
    this.bucket = config.get('S3_BUCKET');
    this.s3 = new S3Client({
      endpoint: config.get('S3_ENDPOINT'),
      region: config.get('S3_REGION'),
      credentials: {
        accessKeyId: config.get('S3_ACCESS_KEY'),
        secretAccessKey: config.get('S3_SECRET_KEY'),
      },
      forcePathStyle: config.get('S3_FORCE_PATH_STYLE'),
    });
  }

  private sanitizeKey(key: string): string {
    const sanitized = key.replace(/\.\.\//g, '').replace(/^\/+/, '');
    if (!sanitized || sanitized.includes('\0')) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return sanitized;
  }

  async upload(key: string, body: Buffer | ReadableStream, contentType: string): Promise<string> {
    const safeKey = this.sanitizeKey(key);
    const params: PutObjectCommandInput = {
      Bucket: this.bucket,
      Key: safeKey,
      Body: body,
      ContentType: contentType,
    };

    await this.s3.send(new PutObjectCommand(params));
    this.logger.debug(`Uploaded ${safeKey} to ${this.bucket}`);
    return safeKey;
  }

  async getSignedUploadUrl(key: string, contentType: string, expiresIn = 3600): Promise<string> {
    const safeKey = this.sanitizeKey(key);
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: safeKey,
      ContentType: contentType,
    });

    return getSignedUrl(this.s3, command, { expiresIn });
  }

  async getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
    const safeKey = this.sanitizeKey(key);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: safeKey,
    });

    return getSignedUrl(this.s3, command, { expiresIn });
  }

  async exists(key: string): Promise<boolean> {
    const safeKey = this.sanitizeKey(key);
    try {
      await this.s3.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async headObject(
    key: string,
  ): Promise<{ contentLength: number; contentType: string | undefined } | null> {
    const safeKey = this.sanitizeKey(key);
    try {
      const result = await this.s3.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
        }),
      );
      return {
        contentLength: result.ContentLength ?? 0,
        contentType: result.ContentType,
      };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const safeKey = this.sanitizeKey(key);
    await this.s3.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      }),
    );
    this.logger.debug(`Deleted ${safeKey} from ${this.bucket}`);
  }
}
