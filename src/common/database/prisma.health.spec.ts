import { HealthCheckError } from '@nestjs/terminus';
import { PrismaHealthIndicator } from './prisma.health';
import { PrismaService } from './prisma.service';

describe('PrismaHealthIndicator', () => {
  let indicator: PrismaHealthIndicator;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as jest.Mocked<PrismaService>;

    indicator = new PrismaHealthIndicator(prisma);
  });

  it('should return healthy status with latency', async () => {
    const result = await indicator.isHealthy('database');

    expect(result).toHaveProperty('database');
    expect(result['database'].status).toBe('up');
    expect(result['database'].latencyMs).toEqual(expect.any(Number));
  });

  it('should throw HealthCheckError when database query fails', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('Connection lost'));

    await expect(indicator.isHealthy('database')).rejects.toThrow(HealthCheckError);
  });

  it('should include error message when database query fails', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('Timeout'));

    try {
      await indicator.isHealthy('database');
      fail('Expected HealthCheckError');
    } catch (error) {
      expect(error).toBeInstanceOf(HealthCheckError);
      expect((error as HealthCheckError).message).toBe('Database check failed');
    }
  });

  it('should handle non-Error objects in catch block', async () => {
    prisma.$queryRaw.mockRejectedValue('string error');

    await expect(indicator.isHealthy('database')).rejects.toThrow(HealthCheckError);
  });
});
