import { MediaResolver } from './media.resolver';
import { MediaService } from '../services/media.service';

describe('MediaResolver', () => {
  let resolver: MediaResolver;
  let mediaService: jest.Mocked<MediaService>;

  const mockMediaAsset = {
    id: 'media-1',
    productId: 'prod-1',
    variantId: null,
    url: 'media/abc123.jpg',
    mimeType: 'image/jpeg',
    type: 'IMAGE',
    position: 0,
  };

  beforeEach(() => {
    mediaService = {
      requestUpload: jest.fn(),
      confirmUpload: jest.fn(),
      reorder: jest.fn(),
      delete: jest.fn(),
      findByProductId: jest.fn(),
      findByVariantId: jest.fn(),
    } as unknown as jest.Mocked<MediaService>;

    resolver = new MediaResolver(mediaService);
  });

  describe('requestMediaUpload', () => {
    const validInput = {
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      productId: 'prod-1',
    };

    it('should request upload and return mediaAsset with uploadUrl', async () => {
      const uploadResult = {
        mediaAsset: mockMediaAsset,
        uploadUrl: 'https://s3.example.com/presigned-url',
      };
      mediaService.requestUpload.mockResolvedValue(uploadResult as never);

      const result = await resolver.requestMediaUpload(validInput);

      expect(mediaService.requestUpload).toHaveBeenCalledWith({
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        productId: 'prod-1',
      });
      expect(result).toEqual({
        mediaAsset: mockMediaAsset,
        uploadUrl: 'https://s3.example.com/presigned-url',
      });
    });

    it('should return VALIDATION_ERROR for empty fileName', async () => {
      const invalidInput = { fileName: '', mimeType: 'image/jpeg' };

      const result = await resolver.requestMediaUpload(invalidInput);

      expect(result).toEqual({
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: expect.arrayContaining([
          expect.objectContaining({ field: 'fileName' }),
        ]),
      });
      expect(mediaService.requestUpload).not.toHaveBeenCalled();
    });
  });

  describe('confirmMediaUpload', () => {
    it('should confirm upload and return mediaAsset', async () => {
      mediaService.confirmUpload.mockResolvedValue(mockMediaAsset as never);

      const result = await resolver.confirmMediaUpload('media-1');

      expect(mediaService.confirmUpload).toHaveBeenCalledWith('media-1');
      expect(result).toEqual({ mediaAsset: mockMediaAsset });
    });

    it('should return NOT_FOUND when service returns null', async () => {
      mediaService.confirmUpload.mockResolvedValue(null as never);

      const result = await resolver.confirmMediaUpload('media-999');

      expect(result).toEqual({
        message: 'Media asset not found',
        code: 'NOT_FOUND',
        entity: 'MediaAsset',
        entityId: 'media-999',
      });
    });
  });

  describe('reorderMedia', () => {
    it('should delegate to service.reorder with ids and options', async () => {
      const reorderedAssets = [
        { ...mockMediaAsset, id: 'media-2', position: 0 },
        { ...mockMediaAsset, id: 'media-1', position: 1 },
      ];
      mediaService.reorder.mockResolvedValue(reorderedAssets as never);

      const result = await resolver.reorderMedia(
        ['media-2', 'media-1'],
        'prod-1',
        undefined,
      );

      expect(mediaService.reorder).toHaveBeenCalledWith(
        ['media-2', 'media-1'],
        { productId: 'prod-1', variantId: undefined },
      );
      expect(result).toEqual(reorderedAssets);
    });
  });

  describe('deleteMedia', () => {
    it('should delete media and return success', async () => {
      mediaService.delete.mockResolvedValue(true as never);

      const result = await resolver.deleteMedia('media-1');

      expect(mediaService.delete).toHaveBeenCalledWith('media-1');
      expect(result).toEqual({ success: true });
    });

    it('should return NOT_FOUND when service returns false', async () => {
      mediaService.delete.mockResolvedValue(false as never);

      const result = await resolver.deleteMedia('media-999');

      expect(result).toEqual({
        message: 'Media asset not found',
        code: 'NOT_FOUND',
        entity: 'MediaAsset',
        entityId: 'media-999',
      });
    });
  });
});
