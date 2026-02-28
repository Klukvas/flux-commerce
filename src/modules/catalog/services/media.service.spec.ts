import { MediaService } from './media.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';

describe('MediaService', () => {
  let service: MediaService;
  let prisma: jest.Mocked<PrismaService>;
  let storage: jest.Mocked<StorageService>;

  const mockMediaAsset = {
    id: 'media-1',
    productId: 'prod-1',
    variantId: null,
    url: 'media/abc123.jpg',
    altText: null,
    mimeType: 'image/jpeg',
    width: null,
    height: null,
    fileSize: null,
    position: 0,
    type: 'IMAGE' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      mediaAsset: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        aggregate: jest.fn(),
      },
      $transaction: jest.fn((updates) => Promise.all(updates)),
    } as unknown as jest.Mocked<PrismaService>;

    storage = {
      getSignedUploadUrl: jest.fn().mockResolvedValue('https://s3.example.com/presigned-url'),
      delete: jest.fn().mockResolvedValue(undefined),
      exists: jest.fn().mockResolvedValue(true),
    } as unknown as jest.Mocked<StorageService>;

    service = new MediaService(prisma, storage);
  });

  describe('requestUpload', () => {
    it('should create media asset and return presigned URL', async () => {
      (prisma.mediaAsset.aggregate as jest.Mock).mockResolvedValue({ _max: { position: -1 } });
      (prisma.mediaAsset.create as jest.Mock).mockResolvedValue(mockMediaAsset);

      const result = await service.requestUpload({
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        productId: 'prod-1',
      });

      expect(result.mediaAsset).toEqual(mockMediaAsset);
      expect(result.uploadUrl).toBe('https://s3.example.com/presigned-url');
      expect(storage.getSignedUploadUrl).toHaveBeenCalled();
    });

    it('should resolve DOCUMENT media type for application/pdf', async () => {
      (prisma.mediaAsset.aggregate as jest.Mock).mockResolvedValue({ _max: { position: 0 } });
      (prisma.mediaAsset.create as jest.Mock).mockImplementation(({ data }) => {
        return Promise.resolve({ ...mockMediaAsset, type: data.type });
      });

      await service.requestUpload({
        fileName: 'manual.pdf',
        mimeType: 'application/pdf',
      });

      expect(prisma.mediaAsset.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'DOCUMENT' }),
        }),
      );
    });

    it('should resolve correct media type from MIME', async () => {
      (prisma.mediaAsset.aggregate as jest.Mock).mockResolvedValue({ _max: { position: 0 } });
      (prisma.mediaAsset.create as jest.Mock).mockImplementation(({ data }) => {
        return Promise.resolve({ ...mockMediaAsset, type: data.type });
      });

      await service.requestUpload({
        fileName: 'video.mp4',
        mimeType: 'video/mp4',
      });

      expect(prisma.mediaAsset.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'VIDEO' }),
        }),
      );
    });
  });

  describe('confirmUpload', () => {
    it('should return media asset when S3 object exists', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(mockMediaAsset);
      (storage.exists as jest.Mock).mockResolvedValue(true);

      const result = await service.confirmUpload('media-1');
      expect(result).toEqual(mockMediaAsset);
      expect(storage.exists).toHaveBeenCalledWith('media/abc123.jpg');
    });

    it('should return null for non-existent media', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.confirmUpload('missing');
      expect(result).toBeNull();
    });

    it('should return null when S3 object not found', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(mockMediaAsset);
      (storage.exists as jest.Mock).mockResolvedValue(false);

      const result = await service.confirmUpload('media-1');
      expect(result).toBeNull();
    });
  });

  describe('reorder', () => {
    it('should update position fields in order with scope validation', async () => {
      const ids = ['media-1', 'media-2', 'media-3'];
      (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue(
        ids.map((id) => ({ id, productId: 'prod-1', variantId: null })),
      );
      (prisma.mediaAsset.update as jest.Mock).mockImplementation(({ where, data }) =>
        Promise.resolve({ ...mockMediaAsset, id: where.id, position: data.position }),
      );

      const result = await service.reorder(ids, { productId: 'prod-1' });
      expect(result).toHaveLength(3);
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw if media assets belong to different products', async () => {
      const ids = ['media-1', 'media-2'];
      (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue([
        { id: 'media-1', productId: 'prod-1', variantId: null },
        { id: 'media-2', productId: 'prod-2', variantId: null },
      ]);

      await expect(service.reorder(ids, { productId: 'prod-1' })).rejects.toThrow(
        'All media assets must belong to the same product',
      );
    });

    it('should throw if some media IDs not found', async () => {
      (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue([
        { id: 'media-1', productId: 'prod-1', variantId: null },
      ]);

      await expect(
        service.reorder(['media-1', 'missing'], { productId: 'prod-1' }),
      ).rejects.toThrow('One or more media asset IDs not found');
    });
  });

  describe('delete', () => {
    it('should delete from S3 and database', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(mockMediaAsset);
      (prisma.mediaAsset.delete as jest.Mock).mockResolvedValue(mockMediaAsset);

      const result = await service.delete('media-1');
      expect(result).toBe(true);
      expect(storage.delete).toHaveBeenCalledWith('media/abc123.jpg');
      expect(prisma.mediaAsset.delete).toHaveBeenCalledWith({ where: { id: 'media-1' } });
    });

    it('should return false for non-existent media', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.delete('missing');
      expect(result).toBe(false);
    });

    it('should still delete DB record if S3 delete fails', async () => {
      (prisma.mediaAsset.findUnique as jest.Mock).mockResolvedValue(mockMediaAsset);
      (storage.delete as jest.Mock).mockRejectedValue(new Error('S3 error'));
      (prisma.mediaAsset.delete as jest.Mock).mockResolvedValue(mockMediaAsset);

      const result = await service.delete('media-1');
      expect(result).toBe(true);
      expect(prisma.mediaAsset.delete).toHaveBeenCalled();
    });
  });

  describe('findByProductId', () => {
    it('should return media ordered by position', async () => {
      (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue([mockMediaAsset]);

      const result = await service.findByProductId('prod-1');
      expect(result).toHaveLength(1);
      expect(prisma.mediaAsset.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { productId: 'prod-1' },
          orderBy: { position: 'asc' },
        }),
      );
    });
  });

  describe('findByVariantId', () => {
    it('should return media ordered by position', async () => {
      const variantMedia = { ...mockMediaAsset, variantId: 'var-1', productId: null };
      (prisma.mediaAsset.findMany as jest.Mock).mockResolvedValue([variantMedia]);

      const result = await service.findByVariantId('var-1');
      expect(result).toHaveLength(1);
      expect(prisma.mediaAsset.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { variantId: 'var-1' },
          orderBy: { position: 'asc' },
        }),
      );
    });
  });
});
