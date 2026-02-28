import { of } from 'rxjs';
import { GqlExecutionContext } from '@nestjs/graphql';
import { LoggingInterceptor } from './logging.interceptor';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlExecutionContext: { create: jest.fn() } };
});

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;

  beforeEach(() => {
    interceptor = new LoggingInterceptor();
  });

  it('should pass through the value from next.handle()', (done) => {
    const mockData = { id: 1, name: 'Test' };

    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getInfo: jest.fn().mockReturnValue({ fieldName: 'getUser' }),
    });

    const context = {
      getHandler: jest.fn().mockReturnValue({ name: 'fallbackHandler' }),
    } as any;

    const callHandler = { handle: () => of(mockData) };

    interceptor.intercept(context, callHandler).subscribe({
      next: (value) => {
        expect(value).toEqual(mockData);
      },
      complete: () => done(),
    });
  });

  it('should use fieldName from GQL info for logging', (done) => {
    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getInfo: jest.fn().mockReturnValue({ fieldName: 'getProducts' }),
    });

    const context = {
      getHandler: jest.fn().mockReturnValue({ name: 'handler' }),
    } as any;

    const callHandler = { handle: () => of('result') };

    // Spy on Logger prototype
    const logSpy = jest.spyOn((interceptor as any).logger, 'log').mockImplementation();

    interceptor.intercept(context, callHandler).subscribe({
      complete: () => {
        expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('getProducts'));
        logSpy.mockRestore();
        done();
      },
    });
  });

  it('should fallback to handler name when info is not available', (done) => {
    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getInfo: jest.fn().mockReturnValue(undefined),
    });

    const context = {
      getHandler: jest.fn().mockReturnValue({ name: 'myHandler' }),
    } as any;

    const callHandler = { handle: () => of('result') };

    const logSpy = jest.spyOn((interceptor as any).logger, 'log').mockImplementation();

    interceptor.intercept(context, callHandler).subscribe({
      complete: () => {
        expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('myHandler'));
        logSpy.mockRestore();
        done();
      },
    });
  });

  it('should include duration in the log message', (done) => {
    (GqlExecutionContext.create as jest.Mock).mockReturnValue({
      getInfo: jest.fn().mockReturnValue({ fieldName: 'test' }),
    });

    const context = {
      getHandler: jest.fn().mockReturnValue({ name: 'handler' }),
    } as any;

    const callHandler = { handle: () => of('result') };

    const logSpy = jest.spyOn((interceptor as any).logger, 'log').mockImplementation();

    interceptor.intercept(context, callHandler).subscribe({
      complete: () => {
        expect(logSpy).toHaveBeenCalledWith(expect.stringMatching(/\d+ms/));
        logSpy.mockRestore();
        done();
      },
    });
  });
});
