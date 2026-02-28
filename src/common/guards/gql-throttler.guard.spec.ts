import { GqlExecutionContext } from '@nestjs/graphql';
import { GqlThrottlerGuard } from './gql-throttler.guard';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

describe('GqlThrottlerGuard', () => {
  let guard: GqlThrottlerGuard;

  beforeEach(() => {
    // GqlThrottlerGuard extends ThrottlerGuard which requires some DI.
    // We only test the getRequestResponse override, so we construct via
    // Object.create to bypass the parent constructor.
    guard = Object.create(GqlThrottlerGuard.prototype);
  });

  it('should extract req and res from GQL context', () => {
    const mockReq = { ip: '127.0.0.1' };
    const mockRes = { statusCode: 200 };

    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getContext: jest.fn().mockReturnValue({ req: mockReq, res: mockRes }),
    });

    const context = {} as any;
    const result = guard.getRequestResponse(context);

    expect(result).toEqual({ req: mockReq, res: mockRes });
    expect(GqlExecutionContext.create).toHaveBeenCalledWith(context);
  });
});
