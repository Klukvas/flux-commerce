import { SearchService } from './search.service';
import { AppConfigService } from '../config/config.service';

jest.mock('meilisearch', () => ({
  MeiliSearch: jest.fn().mockImplementation(() => ({
    health: jest.fn(),
    index: jest.fn(),
  })),
}));

describe('SearchService', () => {
  let service: SearchService;
  let mockConfig: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    mockConfig = {
      get: jest.fn().mockImplementation((key: string) => {
        const values: Record<string, string> = {
          MEILISEARCH_HOST: 'http://localhost:7700',
          MEILISEARCH_API_KEY: 'test-key',
        };
        return values[key];
      }),
    } as unknown as jest.Mocked<AppConfigService>;

    service = new SearchService(mockConfig);
  });

  it('should create MeiliSearch client with config values', () => {
    expect(service.client).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should log success when health check passes', async () => {
      (service.client.health as jest.Mock).mockResolvedValue({ status: 'available' });

      await expect(service.onModuleInit()).resolves.not.toThrow();
    });

    it('should not throw when Meilisearch is unavailable', async () => {
      (service.client.health as jest.Mock).mockRejectedValue(new Error('Connection refused'));

      await expect(service.onModuleInit()).resolves.not.toThrow();
    });

    it('should handle non-Error objects gracefully', async () => {
      (service.client.health as jest.Mock).mockRejectedValue('string error');

      await expect(service.onModuleInit()).resolves.not.toThrow();
    });
  });
});
