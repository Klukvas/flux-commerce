import { HealthCheckError } from '@nestjs/terminus';
import { SearchHealthIndicator } from './search.health';
import { SearchService } from './search.service';

describe('SearchHealthIndicator', () => {
  let indicator: SearchHealthIndicator;
  let search: jest.Mocked<SearchService>;

  beforeEach(() => {
    search = {
      client: {
        health: jest.fn().mockResolvedValue({ status: 'available' }),
      },
    } as unknown as jest.Mocked<SearchService>;

    indicator = new SearchHealthIndicator(search);
  });

  it('should return healthy status when Meilisearch is available', async () => {
    const result = await indicator.isHealthy('meilisearch');

    expect(result).toHaveProperty('meilisearch');
    expect(result['meilisearch'].status).toBe('up');
    expect(result['meilisearch'].latencyMs).toEqual(expect.any(Number));
  });

  it('should return unhealthy status when Meilisearch status is not available', async () => {
    (search.client.health as jest.Mock).mockResolvedValue({ status: 'degraded' });

    const result = await indicator.isHealthy('meilisearch');

    expect(result['meilisearch'].status).toBe('down');
  });

  it('should throw HealthCheckError when health check fails', async () => {
    (search.client.health as jest.Mock).mockRejectedValue(new Error('Connection refused'));

    await expect(indicator.isHealthy('meilisearch')).rejects.toThrow(HealthCheckError);
  });

  it('should include error message from Error objects', async () => {
    (search.client.health as jest.Mock).mockRejectedValue(new Error('Network timeout'));

    try {
      await indicator.isHealthy('meilisearch');
      fail('Expected HealthCheckError');
    } catch (error) {
      expect(error).toBeInstanceOf(HealthCheckError);
      expect((error as HealthCheckError).message).toBe('Meilisearch check failed');
    }
  });

  it('should handle non-Error thrown objects', async () => {
    (search.client.health as jest.Mock).mockRejectedValue('raw error');

    await expect(indicator.isHealthy('meilisearch')).rejects.toThrow(HealthCheckError);
  });
});
