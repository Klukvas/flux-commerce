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
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { GUEST_TOKEN_COOKIE_NAME } from '../../modules/auth/constants/auth.constants.js';

export const TOKEN_SERVICE = 'TOKEN_SERVICE';
export const GUEST_SESSION_SERVICE = 'GUEST_SESSION_SERVICE';

export interface TokenVerifier {
  verifyAccessToken(token: string): {
    sub: string;
    type: string;
    roles?: string[];
    permissions?: string[];
    salesChannelId?: string | null;
  };
}

export interface GuestValidator {
  validate(token: string): Promise<boolean>;
  extend(token: string): Promise<void>;
}

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly logger = new Logger(AuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_SERVICE) @Optional() private readonly tokenService?: TokenVerifier,
    @Inject(GUEST_SESSION_SERVICE) @Optional() private readonly guestService?: GuestValidator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{
      req: {
        user?: unknown;
        guestToken?: string;
        headers: Record<string, string | undefined>;
        cookies?: Record<string, string>;
      };
    }>();

    // Try JWT authentication
    const authHeader = req.headers['authorization'];
    if (authHeader?.startsWith('Bearer ') && this.tokenService) {
      const token = authHeader.slice(7);
      try {
        const payload = this.tokenService.verifyAccessToken(token);
        req.user = {
          id: payload.sub,
          type: payload.type,
          roles: payload.roles ?? [],
          permissions: payload.permissions ?? [],
          salesChannelId: payload.salesChannelId ?? null,
        };
      } catch {
        if (!isPublic) {
          return false;
        }
      }
    }

    // Try guest token
    if (!req.user && this.guestService) {
      const guestToken = req.cookies?.[GUEST_TOKEN_COOKIE_NAME];
      if (guestToken) {
        const valid = await this.guestService.validate(guestToken);
        if (valid) {
          req.guestToken = guestToken;
          await this.guestService.extend(guestToken);
        }
      }
    }

    if (isPublic) {
      return true;
    }

    return !!req.user;
  }
}
