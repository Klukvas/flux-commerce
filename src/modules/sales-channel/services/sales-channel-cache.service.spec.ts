import { Test } from '@nestjs/testing';
import { SalesChannelCacheService } from './sales-channel-cache.service.js';
import { RedisService } from '../../../common/redis/redis.service.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';

describe('SalesChannelCacheService', () => {
  let service: SalesChannelCacheService;
  let redis: {
    get: jest.Mock;
    set: jest.Mock;
    del: jest.Mock;
    scan: jest.Mock;
  };

  const mockChannel: CachedChannelData = {
    id: 'ch-1',
    name: 'Web Store',
    slug: 'web-store',
    defaultCurrencyCode: 'USD',
    defaultLocale: 'en-US',
    isActive: true,
    metadata: null,
  };

  beforeEach(async () => {
    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      scan: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        SalesChannelCacheService,
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    service = module.get(SalesChannelCacheService);
  });

  describe('getByKeyHash', () => {
    it('returns parsed channel on cache hit', async () => {
      redis.get.mockResolvedValue(JSON.stringify(mockChannel));

      const result = await service.getByKeyHash('abc123');

      expect(result).toEqual(mockChannel);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:sales-channel:key:abc123');
    });

    it('returns null on cache miss', async () => {
      redis.get.mockResolvedValue(null);

      const result = await service.getByKeyHash('abc123');

      expect(result).toBeNull();
    });

    it('returns null on parse error', async () => {
      redis.get.mockResolvedValue('invalid-json{');

      const result = await service.getByKeyHash('abc123');

      expect(result).toBeNull();
    });
  });

  describe('getById', () => {
    it('returns parsed channel on cache hit', async () => {
      redis.get.mockResolvedValue(JSON.stringify(mockChannel));

      const result = await service.getById('ch-1');

      expect(result).toEqual(mockChannel);
      expect(redis.get).toHaveBeenCalledWith('efluxcom:sales-channel:id:ch-1');
    });
  });

  describe('setByKeyHash', () => {
    it('sets channel with TTL', async () => {
      redis.set.mockResolvedValue('OK');

      await service.setByKeyHash('abc123', mockChannel);

      expect(redis.set).toHaveBeenCalledWith(
        'efluxcom:sales-channel:key:abc123',
        JSON.stringify(mockChannel),
        'EX',
        3600,
      );
    });
  });

  describe('setById', () => {
    it('sets channel by id with TTL', async () => {
      redis.set.mockResolvedValue('OK');

      await service.setById('ch-1', mockChannel);

      expect(redis.set).toHaveBeenCalledWith(
        'efluxcom:sales-channel:id:ch-1',
        JSON.stringify(mockChannel),
        'EX',
        3600,
      );
    });
  });

  describe('invalidateByKeyHash', () => {
    it('deletes key from cache', async () => {
      redis.del.mockResolvedValue(1);

      await service.invalidateByKeyHash('abc123');

      expect(redis.del).toHaveBeenCalledWith('efluxcom:sales-channel:key:abc123');
    });
  });

  describe('invalidateById', () => {
    it('deletes id key from cache', async () => {
      redis.del.mockResolvedValue(1);

      await service.invalidateById('ch-1');

      expect(redis.del).toHaveBeenCalledWith('efluxcom:sales-channel:id:ch-1');
    });
  });

  describe('invalidateAll', () => {
    it('scans and deletes all keys', async () => {
      redis.scan.mockResolvedValueOnce(['0', ['efluxcom:sales-channel:key:a', 'efluxcom:sales-channel:id:b']]);
      redis.del.mockResolvedValue(2);

      await service.invalidateAll();

      expect(redis.scan).toHaveBeenCalledWith(0, 'MATCH', 'efluxcom:sales-channel:*', 'COUNT', 100);
      expect(redis.del).toHaveBeenCalledWith('efluxcom:sales-channel:key:a', 'efluxcom:sales-channel:id:b');
    });

    it('handles empty scan result', async () => {
      redis.scan.mockResolvedValueOnce(['0', []]);

      await service.invalidateAll();

      expect(redis.del).not.toHaveBeenCalled();
    });
  });
});
