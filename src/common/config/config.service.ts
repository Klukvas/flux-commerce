import { Injectable } from '@nestjs/common';
import { type EnvConfig, envSchema } from './env.schema.js';

@Injectable()
export class AppConfigService {
  private readonly config: EnvConfig;

  constructor() {
    const result = envSchema.safeParse(process.env);

    if (!result.success) {
      const formatted = result.error.issues
        .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
        .join('\n');
      throw new Error(`Invalid environment variables:\n${formatted}`);
    }

    this.config = Object.freeze(result.data);
  }

  get<K extends keyof EnvConfig>(key: K): EnvConfig[K] {
    return this.config[key];
  }

  get isProduction(): boolean {
    return this.config.NODE_ENV === 'production';
  }

  get isDevelopment(): boolean {
    return this.config.NODE_ENV === 'development';
  }

  get isTest(): boolean {
    return this.config.NODE_ENV === 'test';
  }

  get corsOrigins(): string[] {
    return this.config.CORS_ORIGINS.split(',').map((o) => o.trim());
  }
}
