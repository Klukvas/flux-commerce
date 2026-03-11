import { AttributeCacheService } from './attribute-cache.service';
import { RedisService } from '../../../common/redis/redis.service';

describe('AttributeCacheService', () => {
  let service: AttributeCacheService;
  let redis: jest.Mocked<RedisService>;

  const mockDefinition = {
    id: 'def-1',
    name: 'Color',
    slug: 'color',
    type: 'SELECT',
    options: [{ id: 'opt-1', label: 'Red', value: 'red' }],
  };

  const mockPaginatedResult = {
    definitions: [mockDefinition],
    total: 1,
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

    service = new AttributeCacheService(redis);
  });

  describe('getList', () => {
    it('should return parsed list on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockPaginatedResult));

      const result = await service.getList(1, 20);
      expect(result).toEqual(mockPaginatedResult);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:attr:list:1:20');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getList(1, 20);
      expect(result).toBeNull();
    });

    it('should return null on malformed JSON (cache miss)', async () => {
      (redis.get as jest.Mock).mockResolvedValue('not-json');

      const result = await service.getList(1, 20);
      expect(result).toBeNull();
    });
  });

  describe('setList', () => {
    it('should store list with TTL', async () => {
      await service.setList(1, 20, mockPaginatedResult);
      expect(redis.set).toHaveBeenCalledWith(
        'efluxcom:attr:list:1:20',
        JSON.stringify(mockPaginatedResult),
        'EX',
        3600,
      );
    });
  });

  describe('getById', () => {
    it('should return parsed definition on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockDefinition));

      const result = await service.getById('def-1');
      expect(result).toEqual(mockDefinition);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:attr:id:def-1');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);
      const result = await service.getById('missing');
      expect(result).toBeNull();
    });
  });

  describe('getBySlug', () => {
    it('should return parsed definition on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockDefinition));

      const result = await service.getBySlug('color');
      expect(result).toEqual(mockDefinition);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:attr:slug:color');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);
      const result = await service.getBySlug('missing');
      expect(result).toBeNull();
    });
  });

  describe('setOne', () => {
    it('should store definition under both id and slug keys via pipeline', async () => {
      await service.setOne('def-1', 'color', mockDefinition);

      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:attr:id:def-1',
        JSON.stringify(mockDefinition),
        'EX',
        3600,
      );
      expect(mockPipeline.set).toHaveBeenCalledWith(
        'efluxcom:attr:slug:color',
        JSON.stringify(mockDefinition),
        'EX',
        3600,
      );
      expect(mockPipeline.exec).toHaveBeenCalled();
    });
  });

  describe('invalidateAll', () => {
    it('should scan and delete all attribute keys', async () => {
      (redis.scan as jest.Mock).mockResolvedValueOnce([
        '0',
        ['efluxcom:attr:id:def-1', 'efluxcom:attr:slug:color', 'efluxcom:attr:list:1:20'],
      ]);

      await service.invalidateAll();

      expect(redis.scan).toHaveBeenCalledWith(0, 'MATCH', 'efluxcom:attr:*', 'COUNT', 100);
      expect(redis.del).toHaveBeenCalledWith(
        'efluxcom:attr:id:def-1',
        'efluxcom:attr:slug:color',
        'efluxcom:attr:list:1:20',
      );
    });

    it('should handle multiple scan iterations', async () => {
      (redis.scan as jest.Mock)
        .mockResolvedValueOnce(['42', ['efluxcom:attr:id:def-1']])
        .mockResolvedValueOnce(['0', ['efluxcom:attr:id:def-2']]);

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
