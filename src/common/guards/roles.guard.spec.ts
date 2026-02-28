import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { RolesGuard } from './roles.guard';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: jest.Mocked<Reflector>;

  const handlerFn = jest.fn();
  const classFn = jest.fn();

  const createMockContext = (user?: { roles?: string[]; permissions?: string[] }) => {
    const req = { user };
    const mockContext = {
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
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as jest.Mocked<Reflector>;

    guard = new RolesGuard(reflector);
  });

  it('should return true when no roles or permissions are required', () => {
    const context = createMockContext({ roles: [] });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return true when user has a required role', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'roles') return ['admin'];
      return undefined;
    });
    const context = createMockContext({ roles: ['admin', 'editor'], permissions: [] });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return false when user lacks required role', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'roles') return ['superadmin'];
      return undefined;
    });
    const context = createMockContext({ roles: ['editor'], permissions: [] });

    const result = guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('should return true when user has all required permissions', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'permissions') return ['catalog:read', 'catalog:write'];
      return undefined;
    });
    const context = createMockContext({
      roles: [],
      permissions: ['catalog:read', 'catalog:write', 'orders:read'],
    });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return false when user lacks a required permission', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'permissions') return ['catalog:read', 'catalog:write'];
      return undefined;
    });
    const context = createMockContext({
      roles: [],
      permissions: ['catalog:read'],
    });

    const result = guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('should check both roles and permissions when both are required', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'roles') return ['admin'];
      if (key === 'permissions') return ['catalog:read'];
      return undefined;
    });
    const context = createMockContext({
      roles: ['admin'],
      permissions: ['catalog:read'],
    });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should return false when role matches but permission does not', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'roles') return ['admin'];
      if (key === 'permissions') return ['catalog:write'];
      return undefined;
    });
    const context = createMockContext({
      roles: ['admin'],
      permissions: ['catalog:read'],
    });

    const result = guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('should handle missing user gracefully', () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === 'roles') return ['admin'];
      return undefined;
    });
    const context = createMockContext(undefined);

    const result = guard.canActivate(context);

    expect(result).toBe(false);
  });
});
