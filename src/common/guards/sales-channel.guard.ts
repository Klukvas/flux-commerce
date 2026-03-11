import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
  Inject,
  Logger,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { SKIP_CHANNEL_KEY } from '../decorators/skip-channel.decorator.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import type { CachedChannelData } from '../graphql/gql-context.type.js';

export const SALES_CHANNEL_SERVICE = 'SALES_CHANNEL_SERVICE';

export interface ChannelResolver {
  resolveByApiKey(rawKey: string): Promise<CachedChannelData | null>;
  resolveById(channelId: string): Promise<CachedChannelData | null>;
}

interface RequestWithUser {
  user?: { type?: string; salesChannelId?: string | null };
  salesChannel?: CachedChannelData;
  headers: Record<string, string | undefined>;
}

@Injectable()
export class SalesChannelGuard implements CanActivate {
  private readonly logger = new Logger(SalesChannelGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(SALES_CHANNEL_SERVICE)
    @Optional()
    private readonly channelService?: ChannelResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.channelService) {
      return true;
    }

    const skipChannel = this.reflector.getAllAndOverride<boolean>(SKIP_CHANNEL_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skipChannel) {
      return true;
    }

    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{ req: RequestWithUser }>();

    const rawKey = req.headers['x-sales-channel-api-key'];

    // Admin users: seller → auto-scope to their channel; superadmin → optional header
    if (req.user?.type === 'admin') {
      if (req.user.salesChannelId) {
        // Seller admin: always scope to their own channel (header ignored)
        const resolved = await this.resolveSellerChannel(req, req.user.salesChannelId);
        if (!resolved) {
          this.logger.warn(`Seller admin rejected: channel ${req.user.salesChannelId} not found`);
          return false;
        }
        return true;
      }
      // Superadmin: optionally resolve from header
      if (rawKey) {
        await this.tryResolveChannel(req, rawKey);
      }
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Public endpoints work without header (no channel context)
    if (!rawKey && isPublic) {
      return true;
    }

    // Authenticated customer without header → reject
    if (!rawKey) {
      this.logger.debug('Request rejected: missing x-sales-channel-api-key header');
      return false;
    }

    // Resolve channel from key
    const channel = await this.channelService.resolveByApiKey(rawKey);
    if (!channel) {
      this.logger.debug('Request rejected: invalid or expired sales channel API key');
      return false;
    }

    req.salesChannel = channel;
    return true;
  }

  private async resolveSellerChannel(req: RequestWithUser, channelId: string): Promise<boolean> {
    try {
      const channel = await this.channelService!.resolveById(channelId);
      if (channel) {
        req.salesChannel = channel;
        return true;
      }
      return false;
    } catch (err: unknown) {
      this.logger.warn(`Failed to resolve seller channel ${channelId}: ${String(err)}`);
      return false;
    }
  }

  private async tryResolveChannel(req: RequestWithUser, rawKey: string): Promise<void> {
    try {
      const channel = await this.channelService!.resolveByApiKey(rawKey);
      if (channel) {
        req.salesChannel = channel;
      }
    } catch (err: unknown) {
      this.logger.warn(`Failed to resolve channel for admin request: ${String(err)}`);
    }
  }
}
