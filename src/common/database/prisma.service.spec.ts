import { PrismaService } from './prisma.service';
import { AppConfigService } from '../config/config.service';
import { Logger } from '@nestjs/common';

// Mock PrismaClient to avoid actual DB connection
jest.mock('@prisma/client', () => ({
  PrismaClient: class MockPrismaClient {
    constructor(public readonly _options?: unknown) {}
    $connect = jest.fn().mockResolvedValue(undefined);
    $disconnect = jest.fn().mockResolvedValue(undefined);
    $on = jest.fn();
  },
}));

describe('PrismaService', () => {
  let service: PrismaService;
  let mockConfig: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    mockConfig = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'PRISMA_SLOW_QUERY_MS') return 200;
        return 'postgresql://localhost:5432/test';
      }),
      isDevelopment: true,
    } as unknown as jest.Mocked<AppConfigService>;

    service = new PrismaService(mockConfig);
  });

  describe('onModuleInit', () => {
    it('should connect to the database', async () => {
      await service.onModuleInit();

      expect(service.$connect).toHaveBeenCalledTimes(1);
    });

    it('should register query and warn event listeners', async () => {
      await service.onModuleInit();

      expect((service as any).$on).toHaveBeenCalledWith('query', expect.any(Function));
      expect((service as any).$on).toHaveBeenCalledWith('warn', expect.any(Function));
    });

    it('should log slow queries exceeding threshold', async () => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await service.onModuleInit();

      // Extract the query callback registered with $on('query', ...)
      const queryCallback = ((service as any).$on as jest.Mock).mock.calls.find(
        (call: unknown[]) => call[0] === 'query',
      )?.[1] as (event: { query: string; params: string; duration: number }) => void;

      queryCallback({ query: 'SELECT * FROM products', params: '[]', duration: 300 });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Slow query (300ms)'),
      );

      warnSpy.mockRestore();
    });

    it('should not log queries below threshold', async () => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await service.onModuleInit();

      const queryCallback = ((service as any).$on as jest.Mock).mock.calls.find(
        (call: unknown[]) => call[0] === 'query',
      )?.[1] as (event: { query: string; params: string; duration: number }) => void;

      queryCallback({ query: 'SELECT 1', params: '[]', duration: 50 });

      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Slow query'),
      );

      warnSpy.mockRestore();
    });

    it('should log warn events from Prisma', async () => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

      await service.onModuleInit();

      const warnCallback = ((service as any).$on as jest.Mock).mock.calls.find(
        (call: unknown[]) => call[0] === 'warn',
      )?.[1] as (event: { message: string }) => void;

      warnCallback({ message: 'Pool exhausted' });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Prisma warning: Pool exhausted'),
      );

      warnSpy.mockRestore();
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

  describe('onModuleInit (production mode)', () => {
    let prodService: PrismaService;

    beforeEach(() => {
      const prodConfig = {
        get: jest.fn().mockImplementation((key: string) => {
          if (key === 'PRISMA_SLOW_QUERY_MS') return 200;
          return 'postgresql://localhost:5432/test';
        }),
        isDevelopment: false,
      } as unknown as jest.Mocked<AppConfigService>;

      prodService = new PrismaService(prodConfig);
    });

    it('should pass only warn log level in production', () => {
      // The constructor options are stored on the mock
      const options = (prodService as any)._options as { log: unknown[] };
      expect(options.log).toEqual([{ level: 'warn', emit: 'event' }]);
    });

    it('should still register both event listeners in production', async () => {
      await prodService.onModuleInit();

      expect((prodService as any).$on).toHaveBeenCalledWith('query', expect.any(Function));
      expect((prodService as any).$on).toHaveBeenCalledWith('warn', expect.any(Function));
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect from the database', async () => {
      await service.onModuleDestroy();

      expect(service.$disconnect).toHaveBeenCalledTimes(1);
    });
  });
});
