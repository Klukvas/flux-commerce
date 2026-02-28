import { AdminAuthResolver } from './admin-auth.resolver';
import { AdminAuthService, AdminAuthError } from '../services/admin-auth.service';
import { TokenService } from '../services/token.service';
import { AppConfigService } from '../../../common/config/config.service';
import {
  ADMIN_REFRESH_COOKIE_NAME,
  ADMIN_REFRESH_COOKIE_PATH,
} from '../constants/auth.constants';

describe('AdminAuthResolver', () => {
  let resolver: AdminAuthResolver;
  let authService: jest.Mocked<AdminAuthService>;
  let tokenService: jest.Mocked<TokenService>;
  let config: jest.Mocked<AppConfigService>;

  const mockAdmin = {
    id: 'admin-1',
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    createdAt: new Date('2025-01-01'),
  };

  const mockLoginResult = {
    admin: mockAdmin,
    accessToken: 'admin-access-token',
    refreshToken: 'admin-refresh-token',
    roles: ['admin'],
    permissions: ['read:products', 'write:products'],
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
      login: jest.fn(),
      refreshToken: jest.fn(),
      logout: jest.fn(),
    } as unknown as jest.Mocked<AdminAuthService>;

    tokenService = {
      getRefreshExpirationMs: jest.fn().mockReturnValue(604800000),
    } as unknown as jest.Mocked<TokenService>;

    config = {
      isProduction: false,
    } as unknown as jest.Mocked<AppConfigService>;

    resolver = new AdminAuthResolver(authService, tokenService, config);
  });

  // ── adminLogin ────────────────────────────────────────────

  describe('adminLogin', () => {
    const validInput = {
      email: 'admin@example.com',
      password: 'AdminPass1',
    };

    it('returns success with admin and accessToken on valid credentials', async () => {
      authService.login.mockResolvedValue(mockLoginResult as never);
      const ctx = createGqlContext();

      const result = await resolver.adminLogin(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          admin: expect.objectContaining({
            id: 'admin-1',
            email: 'admin@example.com',
            firstName: 'Admin',
            lastName: 'User',
            roles: [],
          }),
          accessToken: 'admin-access-token',
        }),
      );
    });

    it('sets admin refresh cookie on successful login', async () => {
      authService.login.mockResolvedValue(mockLoginResult as never);
      const ctx = createGqlContext();

      await resolver.adminLogin(validInput, ctx as never);

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        'admin-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          secure: false,
          sameSite: 'strict',
          path: ADMIN_REFRESH_COOKIE_PATH,
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR for invalid email format', async () => {
      const result = await resolver.adminLogin(
        { email: 'not-email', password: 'AdminPass1' },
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
      const result = await resolver.adminLogin(
        { email: 'admin@example.com', password: '' },
        createGqlContext() as never,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid credentials',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when service throws AdminAuthError', async () => {
      authService.login.mockRejectedValue(
        new AdminAuthError('Invalid email or password'),
      );
      const ctx = createGqlContext();

      const result = await resolver.adminLogin(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid email or password',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR for inactive account', async () => {
      authService.login.mockRejectedValue(
        new AdminAuthError('Account is not active (status: SUSPENDED)'),
      );
      const ctx = createGqlContext();

      const result = await resolver.adminLogin(validInput, ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Account is not active (status: SUSPENDED)',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('rethrows non-AdminAuthError errors', async () => {
      authService.login.mockRejectedValue(new Error('Database unavailable'));
      const ctx = createGqlContext();

      await expect(
        resolver.adminLogin(validInput, ctx as never),
      ).rejects.toThrow('Database unavailable');
    });

    it('passes user-agent and ip to service', async () => {
      authService.login.mockResolvedValue(mockLoginResult as never);
      const ctx = createGqlContext();

      await resolver.adminLogin(validInput, ctx as never);

      expect(authService.login).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'admin@example.com' }),
        'test-agent',
        '127.0.0.1',
      );
    });

    it('passes null for missing user-agent and ip', async () => {
      authService.login.mockResolvedValue(mockLoginResult as never);
      const ctx = createGqlContext({
        headers: {},
        ip: undefined,
      });

      await resolver.adminLogin(validInput, ctx as never);

      expect(authService.login).toHaveBeenCalledWith(
        expect.anything(),
        null,
        null,
      );
    });
  });

  // ── adminRefreshToken ─────────────────────────────────────

  describe('adminRefreshToken', () => {
    it('returns new accessToken when refresh token is valid', async () => {
      authService.refreshToken.mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });
      const ctx = createGqlContext({
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'old-admin-token' },
      });

      const result = await resolver.adminRefreshToken(ctx as never);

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
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'old-admin-token' },
      });

      await resolver.adminRefreshToken(ctx as never);

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        'new-refresh-token',
        expect.objectContaining({
          httpOnly: true,
          path: ADMIN_REFRESH_COOKIE_PATH,
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when no cookie is present', async () => {
      const ctx = createGqlContext({ cookies: {} });

      const result = await resolver.adminRefreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'No refresh token provided',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
    });

    it('returns AUTHENTICATION_ERROR when cookies object is undefined', async () => {
      const ctx = createGqlContext({ cookies: undefined });

      const result = await resolver.adminRefreshToken(ctx as never);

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
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'expired-token' },
      });

      const result = await resolver.adminRefreshToken(ctx as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Invalid or expired refresh token',
          code: 'AUTHENTICATION_ERROR',
        }),
      );
      expect(ctx.res.clearCookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        expect.objectContaining({
          httpOnly: true,
          path: ADMIN_REFRESH_COOKIE_PATH,
        }),
      );
    });

    it('passes user-agent and ip to service', async () => {
      authService.refreshToken.mockResolvedValue({
        accessToken: 'token',
        refreshToken: 'token',
      });
      const ctx = createGqlContext({
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'some-token' },
      });

      await resolver.adminRefreshToken(ctx as never);

      expect(authService.refreshToken).toHaveBeenCalledWith(
        'some-token',
        'test-agent',
        '127.0.0.1',
      );
    });
  });

  // ── adminLogout ───────────────────────────────────────────

  describe('adminLogout', () => {
    it('calls service logout and clears cookie when token is present', async () => {
      const ctx = createGqlContext({
        cookies: { [ADMIN_REFRESH_COOKIE_NAME]: 'admin-token-to-revoke' },
      });

      const result = await resolver.adminLogout(ctx as never);

      expect(authService.logout).toHaveBeenCalledWith('admin-token-to-revoke');
      expect(ctx.res.clearCookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        expect.objectContaining({
          httpOnly: true,
          path: ADMIN_REFRESH_COOKIE_PATH,
        }),
      );
      expect(result).toEqual({ success: true });
    });

    it('clears cookie without calling logout when no token is present', async () => {
      const ctx = createGqlContext({ cookies: {} });

      const result = await resolver.adminLogout(ctx as never);

      expect(authService.logout).not.toHaveBeenCalled();
      expect(ctx.res.clearCookie).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });

  // ── production mode cookies ───────────────────────────────

  describe('production cookie settings', () => {
    it('sets secure cookie flag to true in production', async () => {
      const prodConfig = {
        isProduction: true,
      } as unknown as jest.Mocked<AppConfigService>;

      const prodResolver = new AdminAuthResolver(
        authService,
        tokenService,
        prodConfig,
      );

      authService.login.mockResolvedValue(mockLoginResult as never);
      const ctx = createGqlContext();

      await prodResolver.adminLogin(
        { email: 'admin@example.com', password: 'AdminPass1' },
        ctx as never,
      );

      expect(ctx.res.cookie).toHaveBeenCalledWith(
        ADMIN_REFRESH_COOKIE_NAME,
        'admin-refresh-token',
        expect.objectContaining({ secure: true }),
      );
    });
  });
});
