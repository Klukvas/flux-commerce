import { AppConfigService } from './config.service';

describe('AppConfigService', () => {
  const originalEnv = process.env;

  const validEnv: Record<string, string> = {
    NODE_ENV: 'test',
    PORT: '3000',
    DATABASE_URL: 'postgresql://localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_ACCESS_SECRET: 'a-very-long-secret-key-at-least-16',
    JWT_ACCESS_EXPIRES_IN: '15m',
    JWT_REFRESH_EXPIRES_IN: '7d',
    S3_ENDPOINT: 'http://localhost:9000',
    S3_REGION: 'us-east-1',
    S3_ACCESS_KEY: 'minioadmin',
    S3_SECRET_KEY: 'minioadmin',
    S3_BUCKET: 'test-bucket',
    MEILISEARCH_HOST: 'http://localhost:7700',
    MEILISEARCH_API_KEY: 'test-key',
    CORS_ORIGINS: 'http://localhost:3001,http://localhost:3002',
    WEBHOOK_ENCRYPTION_KEY:
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' +
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  };

  beforeEach(() => {
    process.env = { ...validEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should parse environment variables successfully', () => {
    const service = new AppConfigService();

    expect(service.get('NODE_ENV')).toBe('test');
    expect(service.get('PORT')).toBe(3000);
    expect(service.get('DATABASE_URL')).toBe('postgresql://localhost:5432/test');
  });

  it('should throw an error for invalid environment variables', () => {
    process.env = { ...validEnv, DATABASE_URL: 'not-a-url' };

    expect(() => new AppConfigService()).toThrow('Invalid environment variables');
  });

  it('should throw when required variables are missing', () => {
    process.env = {};

    expect(() => new AppConfigService()).toThrow('Invalid environment variables');
  });

  it('should return true for isProduction when NODE_ENV is production', () => {
    process.env = { ...validEnv, NODE_ENV: 'production' };
    const service = new AppConfigService();

    expect(service.isProduction).toBe(true);
    expect(service.isDevelopment).toBe(false);
    expect(service.isTest).toBe(false);
  });

  it('should return true for isDevelopment when NODE_ENV is development', () => {
    process.env = { ...validEnv, NODE_ENV: 'development' };
    const service = new AppConfigService();

    expect(service.isDevelopment).toBe(true);
    expect(service.isProduction).toBe(false);
  });

  it('should return true for isTest when NODE_ENV is test', () => {
    const service = new AppConfigService();

    expect(service.isTest).toBe(true);
  });

  it('should parse CORS_ORIGINS into an array and trim whitespace', () => {
    process.env = { ...validEnv, CORS_ORIGINS: ' http://a.com , http://b.com ' };
    const service = new AppConfigService();

    expect(service.corsOrigins).toEqual(['http://a.com', 'http://b.com']);
  });

  it('should freeze the config object', () => {
    const service = new AppConfigService();

    // The internal config should be frozen, so get() returns immutable values
    expect(Object.isFrozen((service as any).config)).toBe(true);
  });
});
