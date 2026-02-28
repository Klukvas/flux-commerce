import { GuestSessionService } from './guest-session.service';
import { RedisService } from '../../../common/redis/redis.service';
import { AppConfigService } from '../../../common/config/config.service';

describe('GuestSessionService', () => {
  let service: GuestSessionService;
  let redis: jest.Mocked<RedisService>;

  beforeEach(() => {
    redis = {
      set: jest.fn().mockResolvedValue('OK'),
      exists: jest.fn().mockResolvedValue(1),
      expire: jest.fn().mockResolvedValue(1),
      del: jest.fn().mockResolvedValue(1),
    } as unknown as jest.Mocked<RedisService>;

    const mockConfig = {
      get: jest.fn().mockReturnValue(2592000), // 30 days
    } as unknown as AppConfigService;

    service = new GuestSessionService(redis, mockConfig);
  });

  describe('create', () => {
    it('should generate a UUID token and store in Redis with TTL', async () => {
      const token = await service.create();
      expect(token).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      expect(redis.set).toHaveBeenCalledWith(`guest:session:${token}`, '1', 'EX', 2592000);
    });
  });

  describe('validate', () => {
    it('should return true when token exists', async () => {
      redis.exists.mockResolvedValue(1);
      const result = await service.validate('some-token');
      expect(result).toBe(true);
      expect(redis.exists).toHaveBeenCalledWith('guest:session:some-token');
    });

    it('should return false when token does not exist', async () => {
      redis.exists.mockResolvedValue(0);
      const result = await service.validate('missing-token');
      expect(result).toBe(false);
    });
  });

  describe('extend', () => {
    it('should reset TTL', async () => {
      await service.extend('some-token');
      expect(redis.expire).toHaveBeenCalledWith('guest:session:some-token', 2592000);
    });
  });

  describe('destroy', () => {
    it('should delete from Redis', async () => {
      await service.destroy('some-token');
      expect(redis.del).toHaveBeenCalledWith('guest:session:some-token');
    });
  });
});
