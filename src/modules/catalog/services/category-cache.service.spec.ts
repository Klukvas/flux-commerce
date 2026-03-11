import { CategoryCacheService } from './category-cache.service';
import { RedisService } from '../../../common/redis/redis.service';

describe('CategoryCacheService', () => {
  let service: CategoryCacheService;
  let redis: jest.Mocked<RedisService>;

  const mockCategory = {
    id: 'cat-1',
    slug: 'clothing',
    name: 'Clothing',
    parentId: null,
    children: [],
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

    service = new CategoryCacheService(redis);
  });

  describe('getTree', () => {
    it('should return parsed categories for root on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify([mockCategory]));

      const result = await service.getTree(null);
      expect(result).toEqual([mockCategory]);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:category:tree:root');
    });

    it('should return parsed categories for parentId on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify([mockCategory]));

      const result = await service.getTree('cat-1');
      expect(result).toEqual([mockCategory]);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:category:tree:cat-1');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getTree(null);
      expect(result).toBeNull();
    });

    it('should return null on malformed JSON (cache miss)', async () => {
      (redis.get as jest.Mock).mockResolvedValue('{broken');

      const result = await service.getTree(null);
      expect(result).toBeNull();
    });
  });

  describe('setTree', () => {
    it('should store categories under tree key with TTL', async () => {
      await service.setTree(null, [mockCategory]);
      expect(redis.set).toHaveBeenCalledWith(
        'efluxcom:category:tree:root',
        JSON.stringify([mockCategory]),
        'EX',
        3600,
      );
    });

    it('should use parentId in key when provided', async () => {
      await service.setTree('cat-1', [mockCategory]);
      expect(redis.set).toHaveBeenCalledWith(
        'efluxcom:category:tree:cat-1',
        JSON.stringify([mockCategory]),
        'EX',
        3600,
      );
    });
  });

  describe('getById', () => {
    it('should return parsed category on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockCategory));

      const result = await service.getById('cat-1');
      expect(result).toEqual(mockCategory);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:category:id:cat-1');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);
      const result = await service.getById('missing');
      expect(result).toBeNull();
    });
  });

  describe('getBySlug', () => {
    it('should return parsed category on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockCategory));

      const result = await service.getBySlug('clothing');
      expect(result).toEqual(mockCategory);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:category:slug:clothing');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);
      const result = await service.getBySlug('missing');
      expect(result).toBeNull();
    });
  });

  describe('setOne', () => {
    it('should store category under both id and slug keys via pipeline', async () => {
      await service.setOne('cat-1', 'clothing', mockCategory);

      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:category:id:cat-1',
        JSON.stringify(mockCategory),
        'EX',
        3600,
      );
      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:category:slug:clothing',
        JSON.stringify(mockCategory),
        'EX',
        3600,
      );
      expect(mockPipeline.exec).toHaveBeenCalled();
    });
  });

  describe('invalidateAll', () => {
    it('should scan and delete all category keys', async () => {
      (redis.scan as jest.Mock).mockResolvedValueOnce([
        '0',
        ['efluxcom:category:id:cat-1', 'efluxcom:category:slug:clothing', 'efluxcom:category:tree:root'],
      ]);

      await service.invalidateAll();

      expect(redis.scan).toHaveBeenCalledWith(0, 'MATCH', 'efluxcom:category:*', 'COUNT', 100);
      expect(redis.del).toHaveBeenCalledWith(
        'efluxcom:category:id:cat-1',
        'efluxcom:category:slug:clothing',
        'efluxcom:category:tree:root',
      );
    });

    it('should handle multiple scan iterations', async () => {
      (redis.scan as jest.Mock)
        .mockResolvedValueOnce(['42', ['efluxcom:category:id:cat-1']])
        .mockResolvedValueOnce(['0', ['efluxcom:category:id:cat-2']]);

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
