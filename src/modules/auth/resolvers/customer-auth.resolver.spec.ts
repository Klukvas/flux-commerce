import { CustomerAuthResolver } from './customer-auth.resolver';
import { CustomerAuthService, CustomerAuthError } from '../services/customer-auth.service';
import { TokenService } from '../services/token.service';
import { AppConfigService } from '../../../common/config/config.service';
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from '../constants/auth.constants';

describe('CustomerAuthResolver', () => {
  let resolver: CustomerAuthResolver;
  let authService: jest.Mocked<CustomerAuthService>;
  let tokenService: jest.Mocked<TokenService>;
  let config: jest.Mocked<AppConfigService>;

  const mockCustomer = {
    id: 'cust-1',
    email: 'test@example.com',
    firstName: 'John',
    lastName: 'Doe',
    phone: '+1234567890',
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  const mockAuthResult = {
    customer: mockCustomer,
    accessToken: 'access-token-123',
    refreshToken: 'refresh-token-123',
  };

  const createGqlContext = (overrides: Record<string, unknown> = {}) => ({
    req: {
      headers: { 'user-agent': 'test-agent' },
      ip: '127.0.0.1',
      cookies: {},
      ...overrides,
    },
    res: {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    },
  });

  beforeEach(() => {
    authService = {
      register: jest.fn(),
      login: jest.fn(),
      refreshToken: jest.fn(),
      logout: jest.fn(),
      requestPasswordReset: jest.fn(),
      resetPassword: jest.fn(),
    } as unknown as jest.Mocked<CustomerAuthService>;

    tokenService = {
      getRefreshExpirationMs: jest.fn().mockReturnValue(604800000),
    } as unknown as jest.Mocked<TokenService>;

    config = {
      isProduction: false,
    } as unknown as jest.Mocked<AppConfigService>;

    resolver = new CustomerAuthResolver(authService, tokenService, config);
  });

  // ── registerCustomer ──────────────────────────────────────

  describe('registerCustomer', () => {
    const validInput = {
      email: 'test@example.com',
      password: 'Password1',
      firstName: 'John',
      lastName: 'Doe',
    };

    it('returns success with customer and accessToken on valid input', async () => {
      authService.register.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      const result = await resolver.registerCustomer(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          customer: expect.objectContaining({
            id: 'cust-1',
            email: 'test@example.com',
          }),
          accessToken: 'access-token-123',
        }),
      );
    });

    it('sets refresh cookie on successful registration', async () => {
      authService.register.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      await resolver.registerCustomer(validInput, ctx as never);

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        'refresh-token-123',
        expect.objectContaining({
          httpOnly: true,
          secure: false,
          sameSite: 'strict',
          path: REFRESH_COOKIE_PATH,
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid email', async () => {
      const result = await resolver.registerCustomer(
        { ...validInput, email: 'not-an-email' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'email' }),
          ]),
        }),
      );
      expect(authService.register).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for short password', async () => {
      const result = await resolver.registerCustomer(
        { ...validInput, password: 'Ab1' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'password' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for password without uppercase', async () => {
      const result = await resolver.registerCustomer(
        { ...validInput, password: 'password1' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'password' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for password without digit', async () => {
      const result = await resolver.registerCustomer(
        { ...validInput, password: 'Passwords' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'password' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty firstName', async () => {
      const result = await resolver.registerCustomer(
        { ...validInput, firstName: '' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'firstName' }),
          ]),
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when service throws CustomerAuthError', async () => {
      authService.register.mockRejectedValue(
        new CustomerAuthError('Email already registered'),
      );
      const ctx = createGqlContext();

      const result = await resolver.registerCustomer(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Email already registered',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('rethrows non-CustomerAuthError errors', async () => {
      authService.register.mockRejectedValue(new Error('DB down'));
      const ctx = createGqlContext();

      await expect(
        resolver.registerCustomer(validInput, ctx as never),
      ).rejects.toThrow('DB down');
    });

    it('passes user-agent and ip to service', async () => {
      authService.register.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      await resolver.registerCustomer(validInput, ctx as never);

      expect(authService.register).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'test@example.com' }),
        'test-agent',
        '127.0.0.1',
      );
    });

    it('passes null for missing user-agent and ip', async () => {
      authService.register.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext({
        headers: {},
        ip: undefined,
      });

      await resolver.registerCustomer(validInput, ctx as never);

      expect(authService.register).toHaveBeenCalledWith(
        expect.anything(),
        null,
        null,
      );
    });
  });

  // ── loginCustomer ─────────────────────────────────────────

  describe('loginCustomer', () => {
    const validInput = {
      email: 'test@example.com',
      password: 'Password1',
    };

    it('returns success with customer and accessToken on valid credentials', async () => {
      authService.login.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      const result = await resolver.loginCustomer(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          customer: expect.objectContaining({ id: 'cust-1' }),
          accessToken: 'access-token-123',
        }),
      );
    });

    it('sets refresh cookie on successful login', async () => {
      authService.login.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      await resolver.loginCustomer(validInput, ctx as never);

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        'refresh-token-123',
        expect.objectContaining({ httpOnly: true }),
      );
    });

    it('returns AUTHENTICATION_ERROR for invalid email format', async () => {
      const result = await resolver.loginCustomer(
        { email: 'bad', password: 'x' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid credentials',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('returns AUTHENTICATION_ERROR for empty password', async () => {
      const result = await resolver.loginCustomer(
        { email: 'test@example.com', password: '' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid credentials',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when service throws CustomerAuthError', async () => {
      authService.login.mockRejectedValue(
        new CustomerAuthError('Invalid email or password'),
      );
      const ctx = createGqlContext();

      const result = await resolver.loginCustomer(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid email or password',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('rethrows non-CustomerAuthError errors', async () => {
      authService.login.mockRejectedValue(new Error('Connection refused'));
      const ctx = createGqlContext();

      await expect(
        resolver.loginCustomer(validInput, ctx as never),
      ).rejects.toThrow('Connection refused');
    });
  });

  // ── refreshToken ──────────────────────────────────────────

  describe('refreshToken', () => {
    it('returns new accessToken when refresh token is valid', async () => {
      authService.refreshToken.mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });
      const ctx = createGqlContext({
        cookies: { [REFRESH_COOKIE_NAME]: 'old-token' },
      });

      const result = await resolver.refreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({ accessToken: 'new-access-token' }),
      );
    });

    it('sets new refresh cookie on successful rotation', async () => {
      authService.refreshToken.mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });
      const ctx = createGqlContext({
        cookies: { [REFRESH_COOKIE_NAME]: 'old-token' },
      });

      await resolver.refreshToken(ctx as never);

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        'new-refresh-token',
        expect.objectContaining({ httpOnly: true }),
      );
    });

    it('returns AUTHENTICATION_ERROR when no cookie is present', async () => {
      const ctx = createGqlContext({ cookies: {} });

      const result = await resolver.refreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'No refresh token provided',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when cookies object is undefined', async () => {
      const ctx = createGqlContext({ cookies: undefined });

      const result = await resolver.refreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'No refresh token provided',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR and clears cookie when token is invalid', async () => {
      authService.refreshToken.mockResolvedValue(null);
      const ctx = createGqlContext({
        cookies: { [REFRESH_COOKIE_NAME]: 'expired-token' },
      });

      const result = await resolver.refreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid or expired refresh token',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
      expect(ctx.res.clearCookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        expect.objectContaining({ httpOnly: true }),
      );
    });
  });

  // ── logoutCustomer ────────────────────────────────────────

  describe('logoutCustomer', () => {
    it('calls service logout and clears cookie when refresh token is present', async () => {
      const ctx = createGqlContext({
        cookies: { [REFRESH_COOKIE_NAME]: 'token-to-revoke' },
      });

      const result = await resolver.logoutCustomer(ctx as never);

      expect(authService.logout).toHaveBeenCalledWith('token-to-revoke');
      expect(ctx.res.clearCookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        expect.objectContaining({ httpOnly: true }),
      );
      expect(result).toEqual({ success: true });
    });

    it('clears cookie without calling logout when no refresh token is present', async () => {
      const ctx = createGqlContext({ cookies: {} });

      const result = await resolver.logoutCustomer(ctx as never);

      expect(authService.logout).not.toHaveBeenCalled();
      expect(ctx.res.clearCookie).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });

  // ── requestPasswordReset ──────────────────────────────────

  describe('requestPasswordReset', () => {
    it('returns success and delegates to service', async () => {
      authService.requestPasswordReset.mockResolvedValue(undefined);

      const result = await resolver.requestPasswordReset('test@example.com');

      expect(authService.requestPasswordReset).toHaveBeenCalledWith(
        'test@example.com',
      );
      expect(result).toEqual({ success: true });
    });

    it('returns success even for non-existent email (prevents enumeration)', async () => {
      authService.requestPasswordReset.mockResolvedValue(undefined);

      const result =
        await resolver.requestPasswordReset('unknown@example.com');

      expect(result).toEqual({ success: true });
    });
  });

  // ── resetPassword ─────────────────────────────────────────

  describe('resetPassword', () => {
    const validInput = {
      token: 'valid-reset-token',
      newPassword: 'NewPassword1',
    };

    it('returns success when token is valid and password is reset', async () => {
      authService.resetPassword.mockResolvedValue(true);

      const result = await resolver.resetPassword(validInput);

      expect(authService.resetPassword).toHaveBeenCalledWith(
        'valid-reset-token',
        'NewPassword1',
      );
      expect(result).toEqual(
        expect.objectContaining({ success: true }),
      );
    });

    it('returns NOT_FOUND when service returns false', async () => {
      authService.resetPassword.mockResolvedValue(false);

      const result = await resolver.resetPassword(validInput);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid or expired reset token',
          code: 'NOT_FOUND',
          entity: 'PasswordResetToken',
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty token', async () => {
      const result = await resolver.resetPassword({
        token: '',
        newPassword: 'ValidPass1',
      });

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'token' }),
          ]),
        }),
      );
      expect(authService.resetPassword).not.toHaveBeenCalled();
    });

    it('returns VALIDATION_ERROR for weak new password', async () => {
      const result = await resolver.resetPassword({
        token: 'valid-token',
        newPassword: 'weak',
      });

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'newPassword' }),
          ]),
        }),
      );
    });
  });

  // ── cookie settings in production mode ────────────────────

  describe('production cookie settings', () => {
    it('sets secure cookie flag to true in production', async () => {
      const prodConfig = {
        isProduction: true,
      } as unknown as jest.Mocked<AppConfigService>;

      const prodResolver = new CustomerAuthResolver(
        authService,
        tokenService,
        prodConfig,
      );

      authService.register.mockResolvedValue(mockAuthResult as never);
      const ctx = createGqlContext();

      await prodResolver.registerCustomer(
        {
          email: 'test@example.com',
          password: 'Password1',
          firstName: 'John',
          lastName: 'Doe',
        },
        ctx as never,
      );

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        REFRESH_COOKIE_NAME,
        'refresh-token-123',
        expect.objectContaining({ secure: true }),
      );
    });
  });
});
