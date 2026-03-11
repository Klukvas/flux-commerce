import { ProductCacheService } from './product-cache.service';
import { RedisService } from '../../../common/redis/redis.service';

describe('ProductCacheService', () => {
  let service: ProductCacheService;
  let redis: jest.Mocked<RedisService>;

  const mockProduct = {
    id: 'prod-1',
    slug: 'test-product',
    name: 'Test Product',
    status: 'ACTIVE',
  };

  let mockPipeline: { set: jest.Mock; del: jest.Mock; exec: jest.Mock };

  beforeEach(() => {
    mockPipeline = {
      set: jest.fn().mockReturnThis(),
      del: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };

    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      scan: jest.fn(),
      pipeline: jest.fn().mockReturnValue(mockPipeline),
    } as unknown as jest.Mocked<RedisService>;

    service = new ProductCacheService(redis);
  });

  describe('getById', () => {
    it('should return parsed product on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockProduct));

      const result = await service.getById('prod-1');
      expect(result).toEqual(mockProduct);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:product:id:prod-1');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getById('missing');
      expect(result).toBeNull();
    });

    it('should return null on malformed JSON (cache miss)', async () => {
      (redis.get as jest.Mock).mockResolvedValue('not-valid-json{');

      const result = await service.getById('prod-1');
      expect(result).toBeNull();
    });
  });

  describe('getBySlug', () => {
    it('should return parsed product on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockProduct));

      const result = await service.getBySlug('test-product');
      expect(result).toEqual(mockProduct);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:product:slug:test-product');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getBySlug('missing');
      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should store product under both id and slug keys via pipeline', async () => {
      await service.set('prod-1', 'test-product', mockProduct);

      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:product:id:prod-1',
        JSON.stringify(mockProduct),
        'EX',
        3600,
      );
      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:product:slug:test-product',
        JSON.stringify(mockProduct),
        'EX',
        3600,
      );
      expect(mockPipeline.exec).toHaveBeenCalled();
    });
  });

  describe('invalidate', () => {
    it('should delete both id and slug keys via pipeline', async () => {
      await service.invalidate('prod-1', 'test-product');

      expect(mockPipeline.del).toHaveBeenCalledWith('efluxcom:product:id:prod-1');
      expect(mockPipeline.del).toHaveBeenCalledWith('efluxcom:product:slug:test-product');
      expect(mockPipeline.exec).toHaveBeenCalled();
    });
  });

  describe('invalidateAll', () => {
    it('should scan and delete all product keys', async () => {
      (redis.scan as jest.Mock).mockResolvedValueOnce([
        '0',
        ['efluxcom:product:id:prod-1', 'efluxcom:product:slug:test-product'],
      ]);

      await service.invalidateAll();

      expect(redis.scan).toHaveBeenCalledWith(0, 'MATCH', 'efluxcom:product:*', 'COUNT', 100);
      expect(redis.del).toHaveBeenCalledWith(
        'efluxcom:product:id:prod-1',
        'efluxcom:product:slug:test-product',
      );
    });

    it('should handle multiple scan iterations', async () => {
      (redis.scan as jest.Mock)
        .mockResolvedValueOnce(['42', ['efluxcom:product:id:prod-1']])
        .mockResolvedValueOnce(['0', ['efluxcom:product:id:prod-2']]);

      await service.invalidateAll();

      expect(redis.scan).toHaveBeenCalledTimes(2);
      expect(redis.del).toHaveBeenCalledTimes(2);
    });

    it('should not call del when no keys found', async () => {
      (redis.scan as jest.Mock).mockResolvedValueOnce(['0', []]);

      await service.invalidateAll();

      expect(redis.del).not.toHaveBeenCalled();
    });
  });
});
