import { ForbiddenException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { CustomerOnlyGuard } from './customer-only.guard';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

describe('CustomerOnlyGuard', () => {
  let guard: CustomerOnlyGuard;

  const createMockContext = (user?: { type: string }) => {
    const req = { user };
    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req }),
    });
    return {} as any;
  };

  beforeEach(() => {
    guard = new CustomerOnlyGuard();
  });

  it('should return true when user type is customer', () => {
    const context = createMockContext({ type: 'customer' });

    const result = guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('should throw ForbiddenException when user type is admin', () => {
    const context = createMockContext({ type: 'admin' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(context)).toThrow(
      'This endpoint is only accessible to customers',
    );
  });

  it('should throw ForbiddenException when user is undefined', () => {
    const context = createMockContext(undefined);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('should throw ForbiddenException for unknown user types', () => {
    const context = createMockContext({ type: 'unknown' });

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
