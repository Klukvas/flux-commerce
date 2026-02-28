import { CartCacheService } from './cart-cache.service';
import { RedisService } from '../../../common/redis/redis.service';

describe('CartCacheService', () => {
  let service: CartCacheService;
  let redis: jest.Mocked<RedisService>;

  const mockCart = {
    id: 'cart-1',
    token: 'token-abc',
    customerId: null,
    currencyCode: 'USD',
    status: 'ACTIVE',
    items: [],
    coupons: [],
  };

  beforeEach(() => {
    redis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    } as unknown as jest.Mocked<RedisService>;

    service = new CartCacheService(redis);
  });

  describe('get', () => {
    it('should return parsed cart on cache hit', async () => {
      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockCart));

      const result = await service.get('token-abc');
      expect(result).toEqual(mockCart);
      expect(redis.get).toHaveBeenCalledWith('cart:token-abc');
    });

    it('should return null on cache miss', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.get('token-missing');
      expect(result).toBeNull();
      expect(redis.get).toHaveBeenCalledWith('cart:token-missing');
    });

    it('should use correct prefix for cache key', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      await service.get('my-token');
      expect(redis.get).toHaveBeenCalledWith('cart:my-token');
    });
  });

  describe('set', () => {
    it('should serialize cart and store with TTL', async () => {
      (redis.set as jest.Mock).mockResolvedValue('OK');

      await service.set('token-abc', mockCart);
      expect(redis.set).toHaveBeenCalledWith(
        'cart:token-abc',
        JSON.stringify(mockCart),
        'EX',
        1800,
      );
    });

    it('should use correct prefix for cache key', async () => {
      (redis.set as jest.Mock).mockResolvedValue('OK');

      await service.set('another-token', { id: 'cart-2' });
      expect(redis.set).toHaveBeenCalledWith(
        'cart:another-token',
        expect.any(String),
        'EX',
        1800,
      );
    });
  });

  describe('invalidate', () => {
    it('should delete cached cart by token', async () => {
      (redis.del as jest.Mock).mockResolvedValue(1);

      await service.invalidate('token-abc');
      expect(redis.del).toHaveBeenCalledWith('cart:token-abc');
    });

    it('should use correct prefix for cache key', async () => {
      (redis.del as jest.Mock).mockResolvedValue(0);

      await service.invalidate('non-existent');
      expect(redis.del).toHaveBeenCalledWith('cart:non-existent');
    });
  });
});
