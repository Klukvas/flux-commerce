import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default(''),
  CORS_ORIGINS: z.string().default('http://localhost:3001'),

  DATABASE_URL: z.string().url(),

  REDIS_URL: z.string().url(),

  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'Must be like 15m, 1h, 7d')
    .default('15m'),
  JWT_REFRESH_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'Must be like 15m, 1h, 7d')
    .default('7d'),

  ADMIN_JWT_ACCESS_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'Must be like 10m, 1h')
    .default('10m'),
  BCRYPT_ROUNDS: z.coerce.number().int().positive().default(12),
  GUEST_SESSION_TTL: z.coerce.number().int().positive().default(2592000),

  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.coerce.boolean().default(false),

  MEILISEARCH_HOST: z.string().url(),
  MEILISEARCH_API_KEY: z.string().min(1),

  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('noreply@efluxcom.local'),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  MONOBANK_TOKEN: z.string().optional(),
  MONOBANK_REDIRECT_URL: z.string().url().optional(),

  NOVA_POSHTA_API_KEY: z.string().optional(),
  NOVA_POSHTA_SENDER_REF: z.string().optional(),
  NOVA_POSHTA_API_URL: z.string().url().default('https://api.novaposhta.ua/v2.0/json/'),

  WEBHOOK_ENCRYPTION_KEY: z.string().min(64),
  WEBHOOK_TIMEOUT_MS: z.coerce.number().default(5000),
  WEBHOOK_MAX_ATTEMPTS: z.coerce.number().default(3),

  PRISMA_SLOW_QUERY_MS: z.coerce.number().int().positive().default(200),

  THROTTLE_TTL: z.coerce.number().int().positive().default(60),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
});

export type EnvConfig = z.infer<typeof envSchema>;
