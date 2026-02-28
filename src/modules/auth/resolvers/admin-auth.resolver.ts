import { Resolver, Mutation, Args, Context } from '@nestjs/graphql';
import { Logger } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../../common/decorators/public.decorator.js';
import { AdminAuthService, AdminAuthError } from '../services/admin-auth.service.js';
import { TokenService } from '../services/token.service.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import { LoginInput, loginSchema } from '../dto/login.input.js';
import {
  AdminLoginPayload,
  AdminLoginSuccess,
  RefreshTokenPayload,
  RefreshTokenSuccess,
  LogoutPayload,
  AuthenticationError,
} from '../models/auth-payloads.model.js';
import {
  ADMIN_REFRESH_COOKIE_NAME,
  ADMIN_REFRESH_COOKIE_PATH,
  AUTH_RATE_LIMIT_TTL_MS,
  AUTH_RATE_LIMIT,
} from '../constants/auth.constants.js';
import type { GqlContext } from '../../../common/graphql/gql-context.type.js';

@Resolver()
export class AdminAuthResolver {
  private readonly logger = new Logger(AdminAuthResolver.name);
  private readonly isProduction: boolean;
  private readonly refreshCookieMaxAge: number;

  constructor(
    private readonly authService: AdminAuthService,
    private readonly tokenService: TokenService,
    config: AppConfigService,
  ) {
    this.isProduction = config.isProduction;
    this.refreshCookieMaxAge = this.tokenService.getRefreshExpirationMs();
  }

  @Public()
  @Throttle({ default: { ttl: AUTH_RATE_LIMIT_TTL_MS, limit: AUTH_RATE_LIMIT } })
  @Mutation(() => AdminLoginPayload)
  async adminLogin(
    @Args('input') input: LoginInput,
    @Context() ctx: GqlContext,
  ): Promise<typeof AdminLoginPayload> {
    const validation = loginSchema.safeParse(input);
    if (!validation.success) {
      const error: AuthenticationError = {
        message: 'Invalid credentials',
        code: 'AUTHENTICATION_ERROR',
      };
      return error;
    }

    try {
      const result = await this.authService.login(
        validation.data,
        ctx.req.headers['user-agent'] ?? null,
        ctx.req.ip ?? null,
      );

      this.setRefreshCookie(ctx.res, result.refreshToken);

      const success: AdminLoginSuccess = {
        admin: {
          id: result.admin.id,
          email: result.admin.email,
          firstName: result.admin.firstName,
          lastName: result.admin.lastName,
          roles: [], // Populated via field resolver from JWT; login returns role names in token
          createdAt: result.admin.createdAt,
        },
        accessToken: result.accessToken,
      };
      return success;
    } catch (error) {
      if (error instanceof AdminAuthError) {
        const authError: AuthenticationError = {
          message: error.message,
          code: 'AUTHENTICATION_ERROR',
        };
        return authError;
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => RefreshTokenPayload)
  async adminRefreshToken(@Context() ctx: GqlContext): Promise<typeof RefreshTokenPayload> {
    const currentToken = ctx.req.cookies?.[ADMIN_REFRESH_COOKIE_NAME] as string | undefined;
    if (!currentToken) {
      const error: AuthenticationError = {
        message: 'No refresh token provided',
        code: 'AUTHENTICATION_ERROR',
      };
      return error;
    }

    const result = await this.authService.refreshToken(
      currentToken,
      ctx.req.headers['user-agent'] ?? null,
      ctx.req.ip ?? null,
    );

    if (!result) {
      this.clearRefreshCookie(ctx.res);
      const error: AuthenticationError = {
        message: 'Invalid or expired refresh token',
        code: 'AUTHENTICATION_ERROR',
      };
      return error;
    }

    this.setRefreshCookie(ctx.res, result.refreshToken);

    const success: RefreshTokenSuccess = { accessToken: result.accessToken };
    return success;
  }

  @Public()
  @Mutation(() => LogoutPayload)
  async adminLogout(@Context() ctx: GqlContext): Promise<LogoutPayload> {
    const currentToken = ctx.req.cookies?.[ADMIN_REFRESH_COOKIE_NAME] as string | undefined;
    if (currentToken) {
      await this.authService.logout(currentToken);
    }

    this.clearRefreshCookie(ctx.res);
    return { success: true };
  }

  private setRefreshCookie(res: GqlContext['res'], token: string): void {
    res.cookie(ADMIN_REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      maxAge: this.refreshCookieMaxAge,
      path: ADMIN_REFRESH_COOKIE_PATH,
    });
  }

  private clearRefreshCookie(res: GqlContext['res']): void {
    res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: ADMIN_REFRESH_COOKIE_PATH,
    });
  }
}
