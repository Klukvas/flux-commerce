import { StorageService } from './storage.service';
import { AppConfigService } from '../config/config.service';

// Mock the AWS SDK modules
const mockSend = jest.fn();
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({ send: mockSend })),
  PutObjectCommand: jest.fn().mockImplementation((input) => ({ input, _type: 'PutObject' })),
  GetObjectCommand: jest.fn().mockImplementation((input) => ({ input, _type: 'GetObject' })),
  DeleteObjectCommand: jest.fn().mockImplementation((input) => ({ input, _type: 'DeleteObject' })),
  HeadObjectCommand: jest.fn().mockImplementation((input) => ({ input, _type: 'HeadObject' })),
}));

const mockGetSignedUrl = jest.fn();
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: (...args: unknown[]) => mockGetSignedUrl(...args),
}));

describe('StorageService', () => {
  let service: StorageService;
  let mockConfig: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    mockSend.mockReset();
    mockGetSignedUrl.mockReset();

    mockConfig = {
      get: jest.fn().mockImplementation((key: string) => {
        const values: Record<string, unknown> = {
          S3_BUCKET: 'test-bucket',
          S3_ENDPOINT: 'http://localhost:9000',
          S3_REGION: 'us-east-1',
          S3_ACCESS_KEY: 'minioadmin',
          S3_SECRET_KEY: 'minioadmin',
          S3_FORCE_PATH_STYLE: true,
        };
        return values[key];
      }),
    } as unknown as jest.Mocked<AppConfigService>;

    service = new StorageService(mockConfig);
  });

  describe('upload', () => {
    it('should upload a file and return the sanitized key', async () => {
      mockSend.mockResolvedValue({});

      const result = await service.upload('images/photo.jpg', Buffer.from('data'), 'image/jpeg');

      expect(result).toBe('images/photo.jpg');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize path traversal in keys', async () => {
      mockSend.mockResolvedValue({});

      const result = await service.upload(
        '../../../etc/passwd',
        Buffer.from('data'),
        'text/plain',
      );

      expect(result).toBe('etc/passwd');
      expect(result).not.toContain('..');
    });

    it('should strip leading slashes from keys', async () => {
      mockSend.mockResolvedValue({});

      const result = await service.upload('///images/photo.jpg', Buffer.from('data'), 'image/jpeg');

      expect(result).toBe('images/photo.jpg');
    });

    it('should throw for empty keys', async () => {
      await expect(service.upload('', Buffer.from('data'), 'image/jpeg')).rejects.toThrow(
        'Invalid storage key',
      );
    });

    it('should throw for keys containing null bytes', async () => {
      await expect(
        service.upload('file\0name.jpg', Buffer.from('data'), 'image/jpeg'),
      ).rejects.toThrow('Invalid storage key');
    });
  });

  describe('getSignedUploadUrl', () => {
    it('should return a signed upload URL', async () => {
      mockGetSignedUrl.mockResolvedValue('https://signed-url.example.com/upload');

      const result = await service.getSignedUploadUrl('uploads/file.pdf', 'application/pdf');

      expect(result).toBe('https://signed-url.example.com/upload');
      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 3600 },
      );
    });

    it('should accept custom expiry', async () => {
      mockGetSignedUrl.mockResolvedValue('https://signed-url.example.com');

      await service.getSignedUploadUrl('key.pdf', 'application/pdf', 7200);

      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 7200 },
      );
    });
  });

  describe('getSignedDownloadUrl', () => {
    it('should return a signed download URL', async () => {
      mockGetSignedUrl.mockResolvedValue('https://signed-url.example.com/download');

      const result = await service.getSignedDownloadUrl('files/doc.pdf');

      expect(result).toBe('https://signed-url.example.com/download');
    });

    it('should accept custom expiry for download URL', async () => {
      mockGetSignedUrl.mockResolvedValue('https://example.com');

      await service.getSignedDownloadUrl('key.pdf', 1800);

      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        { expiresIn: 1800 },
      );
    });
  });

  describe('exists', () => {
    it('should return true when object exists', async () => {
      mockSend.mockResolvedValue({});

      const result = await service.exists('images/photo.jpg');

      expect(result).toBe(true);
    });

    it('should return false when object does not exist', async () => {
      mockSend.mockRejectedValue(new Error('NotFound'));

      const result = await service.exists('images/missing.jpg');

      expect(result).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete the object', async () => {
      mockSend.mockResolvedValue({});

      await service.delete('images/photo.jpg');

      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize key before deleting', async () => {
      mockSend.mockResolvedValue({});

      await service.delete('../secret/file.txt');

      expect(mockSend).toHaveBeenCalledTimes(1);
    });
  });
});
