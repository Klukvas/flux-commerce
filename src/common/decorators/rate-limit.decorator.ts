import { SetMetadata } from '@nestjs/common';

export interface RateLimitOptions {
  readonly ttl: number;
  readonly limit: number;
}

export const RATE_LIMIT_KEY = 'rateLimit';
export const RateLimit = (options: RateLimitOptions) => SetMetadata(RATE_LIMIT_KEY, options);
