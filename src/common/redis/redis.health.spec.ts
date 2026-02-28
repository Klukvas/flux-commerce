import { HealthCheckError } from '@nestjs/terminus';
import { RedisHealthIndicator } from './redis.health';
import { RedisService } from './redis.service';

describe('RedisHealthIndicator', () => {
  let indicator: RedisHealthIndicator;
  let redis: jest.Mocked<RedisService>;

  beforeEach(() => {
    redis = {
      ping: jest.fn().mockResolvedValue('PONG'),
    } as unknown as jest.Mocked<RedisService>;

    indicator = new RedisHealthIndicator(redis);
  });

  it('should return healthy status when ping returns PONG', async () => {
    const result = await indicator.isHealthy('redis');

    expect(result).toHaveProperty('redis');
    expect(result['redis'].status).toBe('up');
    expect(result['redis'].latencyMs).toEqual(expect.any(Number));
  });

  it('should return unhealthy status when ping returns unexpected value', async () => {
    redis.ping.mockResolvedValue('NOT_PONG' as any);

    const result = await indicator.isHealthy('redis');

    expect(result['redis'].status).toBe('down');
  });

  it('should throw HealthCheckError when ping fails', async () => {
    redis.ping.mockRejectedValue(new Error('Connection refused'));

    await expect(indicator.isHealthy('redis')).rejects.toThrow(HealthCheckError);
  });

  it('should handle non-Error thrown objects', async () => {
    redis.ping.mockRejectedValue('string error');

    await expect(indicator.isHealthy('redis')).rejects.toThrow(HealthCheckError);
  });
});
