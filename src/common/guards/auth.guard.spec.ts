import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard, type TokenVerifier, type GuestValidator } from './auth.guard';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let reflector: jest.Mocked<Reflector>;
  let tokenService: jest.Mocked<TokenVerifier>;
  let guestService: jest.Mocked<GuestValidator>;

  const handlerFn = jest.fn();
  const classFn = jest.fn();

  const createMockContext = (req: Record<string, unknown>) => {
    const mockContext = {
      getType: jest.fn().mockReturnValue('graphql'),
      getArgs: jest.fn().mockReturnValue([{}, {}, { req }, {}]),
      getHandler: jest.fn().mockReturnValue(handlerFn),
      getClass: jest.fn().mockReturnValue(classFn),
    };

    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req }),
    });

    return mockContext as any;
  };

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as jest.Mocked<Reflector>;

    tokenService = {
      verifyAccessToken: jest.fn(),
    } as unknown as jest.Mocked<TokenVerifier>;

    guestService = {
      validate: jest.fn(),
      extend: jest.fn(),
    } as unknown as jest.Mocked<GuestValidator>;

    guard = new AuthGuard(reflector, tokenService, guestService);
  });

  it('should return true for public routes even without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const req = { headers: {}, cookies: {} };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return true when a valid JWT token is provided', async () => {
    const req = { headers: { authorization: 'Bearer valid-token' }, cookies: {} } as any;
    const context = createMockContext(req);

    tokenService.verifyAccessToken.mockReturnValue({
      sub: 'user-1',
      type: 'customer',
      roles: ['customer'],
      permissions: ['read'],
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req.user).toEqual({
      id: 'user-1',
      type: 'customer',
      roles: ['customer'],
      permissions: ['read'],
      salesChannelId: null,
    });
  });

  it('should default roles and permissions to empty arrays when missing from payload', async () => {
    const req = { headers: { authorization: 'Bearer valid-token' }, cookies: {} } as any;
    const context = createMockContext(req);

    tokenService.verifyAccessToken.mockReturnValue({
      sub: 'user-2',
      type: 'customer',
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req.user).toEqual({
      id: 'user-2',
      type: 'customer',
      roles: [],
      permissions: [],
      salesChannelId: null,
    });
  });

  it('should return false when token verification fails on a non-public route', async () => {
    const req = { headers: { authorization: 'Bearer invalid-token' }, cookies: {} };
    const context = createMockContext(req);

    tokenService.verifyAccessToken.mockImplementation(() => {
      throw new Error('jwt expired');
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('should return true for public route even when token verification fails', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const req = { headers: { authorization: 'Bearer invalid-token' }, cookies: {} };
    const context = createMockContext(req);

    tokenService.verifyAccessToken.mockImplementation(() => {
      throw new Error('jwt expired');
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return false when no token is provided and route is not public', async () => {
    const req = { headers: {}, cookies: {} };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('should try guest token when no JWT user and guest service is available', async () => {
    const req = { headers: {}, cookies: { guest_token: 'guest-abc' } } as any;
    const context = createMockContext(req);
    reflector.getAllAndOverride.mockReturnValue(true);

    guestService.validate.mockResolvedValue(true);
    guestService.extend.mockResolvedValue(undefined);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req.guestToken).toBe('guest-abc');
    expect(guestService.validate).toHaveBeenCalledWith('guest-abc');
    expect(guestService.extend).toHaveBeenCalledWith('guest-abc');
  });

  it('should not set guest token when guest validation fails', async () => {
    const req = { headers: {}, cookies: { guest_token: 'invalid-guest' } } as any;
    const context = createMockContext(req);
    reflector.getAllAndOverride.mockReturnValue(true);

    guestService.validate.mockResolvedValue(false);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req.guestToken).toBeUndefined();
    expect(guestService.extend).not.toHaveBeenCalled();
  });

  it('should skip guest check when no guest cookie exists', async () => {
    const req = { headers: {}, cookies: {} };
    const context = createMockContext(req);
    reflector.getAllAndOverride.mockReturnValue(true);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(guestService.validate).not.toHaveBeenCalled();
  });

  it('should work without optional tokenService', async () => {
    const guardWithoutToken = new AuthGuard(reflector, undefined, guestService);
    reflector.getAllAndOverride.mockReturnValue(true);
    const req = { headers: { authorization: 'Bearer some-token' }, cookies: {} };
    const context = createMockContext(req);

    const result = await guardWithoutToken.canActivate(context);

    expect(result).toBe(true);
  });

  it('should work without optional guestService', async () => {
    const guardWithoutGuest = new AuthGuard(reflector, tokenService, undefined);
    reflector.getAllAndOverride.mockReturnValue(true);
    const req = { headers: {}, cookies: { guest_token: 'some-guest' } };
    const context = createMockContext(req);

    const result = await guardWithoutGuest.canActivate(context);

    expect(result).toBe(true);
    // guestService not called because it does not exist
  });
});
