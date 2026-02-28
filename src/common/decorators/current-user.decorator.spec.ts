import { GqlExecutionContext } from '@nestjs/graphql';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

// Since @swc/jest doesn't run TypeScript decorators the same way,
// we test the factory function directly by extracting it from the module.
// The CurrentUser decorator is created via createParamDecorator, whose
// first argument is the factory function we want to test.
const mockCreateParamDecorator = jest.fn().mockImplementation((factory: Function) => factory);

jest.mock('@nestjs/common', () => {
  const actual = jest.requireActual('@nestjs/common');
  return {
    ...actual,
    createParamDecorator: (...args: unknown[]) => mockCreateParamDecorator(...args),
  };
});

describe('CurrentUser decorator', () => {
  let factory: (data: unknown, context: any) => unknown;

  beforeEach(async () => {
    // Re-import to get the factory function (since createParamDecorator is mocked to return it)
    jest.resetModules();

    // Re-apply mocks after reset
    jest.mock('@nestjs/common', () => {
      const actual = jest.requireActual('@nestjs/common');
      return {
        ...actual,
        createParamDecorator: (fn: Function) => fn,
      };
    });

    jest.mock('@nestjs/graphql', () => {
      const actual = jest.requireActual('@nestjs/graphql');
      return { ...actual, GqlExecutionContext: { create: jest.fn() } };
    });

    const mod = await import('./current-user.decorator');
    factory = mod.CurrentUser as unknown as (data: unknown, context: any) => unknown;
  });

  it('should extract user from GraphQL context', () => {
    const mockUser = { id: 'user-1', type: 'customer', roles: [], permissions: [] };

    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req: { user: mockUser } }),
    });

    // Need to reimport GqlExecutionContext after resetModules
    const { GqlExecutionContext: GqlCtx } = jest.requireMock('@nestjs/graphql');
    (GqlCtx.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req: { user: mockUser } }),
    });

    const result = factory(undefined, {} as any);

    expect(result).toEqual(mockUser);
  });

  it('should return undefined when no user is on the request', () => {
    const { GqlExecutionContext: GqlCtx } = jest.requireMock('@nestjs/graphql');
    (GqlCtx.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req: {} }),
    });

    const result = factory(undefined, {} as any);

    expect(result).toBeUndefined();
  });
});
