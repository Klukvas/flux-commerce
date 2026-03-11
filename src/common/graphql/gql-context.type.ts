import type { Request, Response } from 'express';

export interface CachedChannelData {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly defaultCurrencyCode: string;
  readonly defaultLocale: string;
  readonly isActive: boolean;
  readonly metadata: unknown;
}

export interface GqlContext {
  readonly req: Request & {
    user?: {
      id: string;
      type: string;
      roles: readonly string[];
      permissions: readonly string[];
      salesChannelId?: string | null;
    };
    salesChannel?: CachedChannelData;
  };
  readonly res: Response;
}
