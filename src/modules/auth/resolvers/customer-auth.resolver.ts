import { Resolver, Mutation, Args, Context } from '@nestjs/graphql';
import { Logger } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../../common/decorators/public.decorator.js';
import { CustomerAuthService, CustomerAuthError } from '../services/customer-auth.service.js';
import { TokenService } from '../services/token.service.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import { RegisterInput, registerSchema } from '../dto/register.input.js';
import { LoginInput, loginSchema } from '../dto/login.input.js';
import { ResetPasswordInput, resetPasswordSchema } from '../dto/reset-password.input.js';
import {
  RegisterPayload,
  RegisterSuccess,
  LoginPayload,
  LoginSuccess,
  RefreshTokenPayload,
  RefreshTokenSuccess,
  RequestPasswordResetSuccess,
  ResetPasswordPayload,
  ResetPasswordSuccess,
  LogoutPayload,
  AuthenticationError,
  GqlValidationError,
  GqlNotFoundError,
} from '../models/auth-payloads.model.js';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  AUTH_RATE_LIMIT_TTL_MS,
  AUTH_RATE_LIMIT,
} from '../constants/auth.constants.js';
import type { GqlContext } from '../../../common/graphql/gql-context.type.js';

@Resolver()
export class CustomerAuthResolver {
  private readonly logger = new Logger(CustomerAuthResolver.name);
  private readonly isProduction: boolean;
  private readonly refreshCookieMaxAge: number;

  constructor(
    private readonly authService: CustomerAuthService,
    private readonly tokenService: TokenService,
    config: AppConfigService,
  ) {
    this.isProduction = config.isProduction;
    this.refreshCookieMaxAge = this.tokenService.getRefreshExpirationMs();
  }

  @Public()
  @Throttle({ default: { ttl: AUTH_RATE_LIMIT_TTL_MS, limit: AUTH_RATE_LIMIT } })
  @Mutation(() => RegisterPayload)
  async registerCustomer(
    @Args('input') input: RegisterInput,
    @Context() ctx: GqlContext,
  ): Promise<typeof RegisterPayload> {
    const validation = registerSchema.safeParse(input);
    if (!validation.success) {
      const error: GqlValidationError = {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
      return error;
    }

    try {
      const result = await this.authService.register(
        validation.data,
        ctx.req.headers['user-agent'] ?? null,
        ctx.req.ip ?? null,
      );

      this.setRefreshCookie(ctx.res, result.refreshToken);

      const success: RegisterSuccess = {
        customer: {
          id: result.customer.id,
          email: result.customer.email,
          firstName: result.customer.firstName,
          lastName: result.customer.lastName,
          phone: result.customer.phone,
          createdAt: result.customer.createdAt,
          updatedAt: result.customer.updatedAt,
        },
        accessToken: result.accessToken,
      };
      return success;
    } catch (error) {
      if (error instanceof CustomerAuthError) {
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
  @Throttle({ default: { ttl: AUTH_RATE_LIMIT_TTL_MS, limit: AUTH_RATE_LIMIT } })
  @Mutation(() => LoginPayload)
  async loginCustomer(
    @Args('input') input: LoginInput,
    @Context() ctx: GqlContext,
  ): Promise<typeof LoginPayload> {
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

      const success: LoginSuccess = {
        customer: {
          id: result.customer.id,
          email: result.customer.email,
          firstName: result.customer.firstName,
          lastName: result.customer.lastName,
          phone: result.customer.phone,
          createdAt: result.customer.createdAt,
          updatedAt: result.customer.updatedAt,
        },
        accessToken: result.accessToken,
      };
      return success;
    } catch (error) {
      if (error instanceof CustomerAuthError) {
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
  async refreshToken(@Context() ctx: GqlContext): Promise<typeof RefreshTokenPayload> {
    const currentToken = ctx.req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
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
  async logoutCustomer(@Context() ctx: GqlContext): Promise<LogoutPayload> {
    const currentToken = ctx.req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (currentToken) {
      await this.authService.logout(currentToken);
    }

    this.clearRefreshCookie(ctx.res);
    return { success: true };
  }

  @Public()
  @Throttle({ default: { ttl: AUTH_RATE_LIMIT_TTL_MS, limit: AUTH_RATE_LIMIT } })
  @Mutation(() => RequestPasswordResetSuccess)
  async requestPasswordReset(@Args('email') email: string): Promise<RequestPasswordResetSuccess> {
    await this.authService.requestPasswordReset(email);
    return { success: true };
  }

  @Public()
  @Mutation(() => ResetPasswordPayload)
  async resetPassword(
    @Args('input') input: ResetPasswordInput,
  ): Promise<typeof ResetPasswordPayload> {
    const validation = resetPasswordSchema.safeParse(input);
    if (!validation.success) {
      const error: GqlValidationError = {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
      return error;
    }

    const result = await this.authService.resetPassword(
      validation.data.token,
      validation.data.newPassword,
    );

    if (!result) {
      const error: GqlNotFoundError = {
        message: 'Invalid or expired reset token',
        code: 'NOT_FOUND',
        entity: 'PasswordResetToken',
        entityId: '',
      };
      return error;
    }

    const success: ResetPasswordSuccess = { success: true };
    return success;
  }

  private setRefreshCookie(res: GqlContext['res'], token: string): void {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      maxAge: this.refreshCookieMaxAge,
      path: REFRESH_COOKIE_PATH,
    });
  }

  private clearRefreshCookie(res: GqlContext['res']): void {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
    });
  }
}
