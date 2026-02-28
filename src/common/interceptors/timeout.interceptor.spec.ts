import { RequestTimeoutException } from '@nestjs/common';
import { Observable, of, delay, firstValueFrom } from 'rxjs';
import { TimeoutInterceptor } from './timeout.interceptor';

describe('TimeoutInterceptor', () => {
  let interceptor: TimeoutInterceptor;

  beforeEach(() => {
    interceptor = new TimeoutInterceptor();
  });

  it('should pass through the value when no timeout occurs', async () => {
    const context = {} as any;
    const callHandler = { handle: () => of('result') };

    const result = await firstValueFrom(interceptor.intercept(context, callHandler));

    expect(result).toBe('result');
  });

  it('should throw RequestTimeoutException when stream takes too long', async () => {
    jest.useFakeTimers();

    const context = {} as any;
    // Create a stream that delays for longer than 30s
    const callHandler = { handle: () => of('result').pipe(delay(31_000)) };

    const resultPromise = firstValueFrom(interceptor.intercept(context, callHandler));

    jest.advanceTimersByTime(31_000);

    await expect(resultPromise).rejects.toThrow(RequestTimeoutException);

    jest.useRealTimers();
  });

  it('should re-throw non-timeout errors as-is', async () => {
    const context = {} as any;
    const customError = new Error('some other error');
    const callHandler = {
      handle: () =>
        new Observable((subscriber) => {
          subscriber.error(customError);
        }),
    };

    await expect(firstValueFrom(interceptor.intercept(context, callHandler))).rejects.toThrow(
      'some other error',
    );
  });
});
