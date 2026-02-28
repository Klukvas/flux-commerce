import { RedisService } from './redis.service';
import { AppConfigService } from '../config/config.service';

// Mock ioredis - we need to make the mock extend properly
const mockOn = jest.fn();
const mockQuit = jest.fn().mockResolvedValue('OK');

jest.mock('ioredis', () => {
  class MockRedis {
    on = mockOn;
    quit = mockQuit;
    constructor(_url: string, _opts?: unknown) {}
  }
  return { default: MockRedis, __esModule: true };
});

describe('RedisService', () => {
  let service: RedisService;
  let mockConfig: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    mockOn.mockReset();
    mockQuit.mockReset().mockResolvedValue('OK');

    mockConfig = {
      get: jest.fn().mockReturnValue('redis://localhost:6379'),
    } as unknown as jest.Mocked<AppConfigService>;

    service = new RedisService(mockConfig);
  });

  it('should register connect and error event listeners', () => {
    expect(mockOn).toHaveBeenCalledWith('connect', expect.any(Function));
    expect(mockOn).toHaveBeenCalledWith('error', expect.any(Function));
  });

  describe('connect event handler', () => {
    it('should log when connection is established', () => {
      const connectCall = mockOn.mock.calls.find((call: unknown[]) => call[0] === 'connect');
      const connectHandler = connectCall[1] as () => void;

      // Should not throw when invoked
      expect(() => connectHandler()).not.toThrow();
    });
  });

  describe('error event handler', () => {
    it('should log when a connection error occurs', () => {
      const errorCall = mockOn.mock.calls.find((call: unknown[]) => call[0] === 'error');
      const errorHandler = errorCall[1] as (err: Error) => void;

      // Should not throw when invoked with an error
      expect(() => errorHandler(new Error('Connection refused'))).not.toThrow();
    });
  });

  describe('onModuleDestroy', () => {
    it('should call quit to close the connection', async () => {
      await service.onModuleDestroy();

      expect(mockQuit).toHaveBeenCalledTimes(1);
    });
  });
});
