import { HealthController } from './health.controller';
import { HealthCheckService, type HealthCheckResult } from '@nestjs/terminus';
import { PrismaHealthIndicator } from '../database/prisma.health';
import { RedisHealthIndicator } from '../redis/redis.health';
import { SearchHealthIndicator } from '../search/search.health';

describe('HealthController', () => {
  let controller: HealthController;
  let healthService: jest.Mocked<HealthCheckService>;
  let dbIndicator: jest.Mocked<PrismaHealthIndicator>;
  let redisIndicator: jest.Mocked<RedisHealthIndicator>;
  let searchIndicator: jest.Mocked<SearchHealthIndicator>;

  const mockHealthResult: HealthCheckResult = {
    status: 'ok',
    info: {
      database: { status: 'up' },
      redis: { status: 'up' },
      meilisearch: { status: 'up' },
    },
    error: {},
    details: {
      database: { status: 'up' },
      redis: { status: 'up' },
      meilisearch: { status: 'up' },
    },
  };

  beforeEach(() => {
    dbIndicator = {
      isHealthy: jest.fn(),
    } as unknown as jest.Mocked<PrismaHealthIndicator>;

    redisIndicator = {
      isHealthy: jest.fn(),
    } as unknown as jest.Mocked<RedisHealthIndicator>;

    searchIndicator = {
      isHealthy: jest.fn(),
    } as unknown as jest.Mocked<SearchHealthIndicator>;

    healthService = {
      check: jest.fn().mockResolvedValue(mockHealthResult),
    } as unknown as jest.Mocked<HealthCheckService>;

    controller = new HealthController(healthService, dbIndicator, redisIndicator, searchIndicator);
  });

  it('should return health check result', async () => {
    const result = await controller.check();

    expect(result).toEqual(mockHealthResult);
    expect(healthService.check).toHaveBeenCalledWith(expect.any(Array));
  });

  it('should register three health indicators', async () => {
    await controller.check();

    const checks = healthService.check.mock.calls[0][0];
    expect(checks).toHaveLength(3);
  });

  it('should call each indicator when health check executes', async () => {
    // Make healthService.check actually invoke the callbacks
    healthService.check.mockImplementation(async (indicators) => {
      for (const indicator of indicators) {
        await indicator();
      }
      return mockHealthResult;
    });

    dbIndicator.isHealthy.mockResolvedValue({ database: { status: 'up' } });
    redisIndicator.isHealthy.mockResolvedValue({ redis: { status: 'up' } });
    searchIndicator.isHealthy.mockResolvedValue({ meilisearch: { status: 'up' } });

    await controller.check();

    expect(dbIndicator.isHealthy).toHaveBeenCalledWith('database');
    expect(redisIndicator.isHealthy).toHaveBeenCalledWith('redis');
    expect(searchIndicator.isHealthy).toHaveBeenCalledWith('meilisearch');
  });
});
