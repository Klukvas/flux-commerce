import { RATE_LIMIT_KEY, RateLimit, type RateLimitOptions } from './rate-limit.decorator';

describe('RateLimit decorator', () => {
  it('should export the RATE_LIMIT_KEY constant', () => {
    expect(RATE_LIMIT_KEY).toBe('rateLimit');
  });

  it('should set metadata with ttl and limit', () => {
    const options: RateLimitOptions = { ttl: 60, limit: 10 };
    const decorator = RateLimit(options);

    // The decorator is a function that sets metadata on a target
    class TestClass {
      testMethod() {}
    }

    decorator(TestClass.prototype, 'testMethod', Object.getOwnPropertyDescriptor(TestClass.prototype, 'testMethod')!);

    const metadata = Reflect.getMetadata(RATE_LIMIT_KEY, TestClass.prototype.testMethod);

    expect(metadata).toEqual({ ttl: 60, limit: 10 });
  });

  it('should handle different rate limit options', () => {
    const options: RateLimitOptions = { ttl: 3600, limit: 100 };
    const decorator = RateLimit(options);

    class TestClass {
      testMethod() {}
    }

    decorator(TestClass.prototype, 'testMethod', Object.getOwnPropertyDescriptor(TestClass.prototype, 'testMethod')!);

    const metadata = Reflect.getMetadata(RATE_LIMIT_KEY, TestClass.prototype.testMethod);

    expect(metadata).toEqual({ ttl: 3600, limit: 100 });
  });
});
