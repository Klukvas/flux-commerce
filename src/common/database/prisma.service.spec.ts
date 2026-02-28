import { PrismaService } from './prisma.service';
import { AppConfigService } from '../config/config.service';

// Mock PrismaClient to avoid actual DB connection
jest.mock('@prisma/client', () => ({
  PrismaClient: class MockPrismaClient {
    constructor(_options?: unknown) {}
    $connect = jest.fn().mockResolvedValue(undefined);
    $disconnect = jest.fn().mockResolvedValue(undefined);
  },
}));

describe('PrismaService', () => {
  let service: PrismaService;
  let mockConfig: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    mockConfig = {
      get: jest.fn().mockReturnValue('postgresql://localhost:5432/test'),
    } as unknown as jest.Mocked<AppConfigService>;

    service = new PrismaService(mockConfig);
  });

  describe('onModuleInit', () => {
    it('should connect to the database', async () => {
      await service.onModuleInit();

      expect(service.$connect).toHaveBeenCalledTimes(1);
    });

    it('should throw and log error when connection fails', async () => {
      const connectionError = new Error('Connection refused');
      (service.$connect as jest.Mock).mockRejectedValue(connectionError);

      await expect(service.onModuleInit()).rejects.toThrow('Connection refused');
    });

    it('should handle non-Error objects in catch block', async () => {
      (service.$connect as jest.Mock).mockRejectedValue('string-error');

      await expect(service.onModuleInit()).rejects.toBe('string-error');
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect from the database', async () => {
      await service.onModuleDestroy();

      expect(service.$disconnect).toHaveBeenCalledTimes(1);
    });
  });
});
