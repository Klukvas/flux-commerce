import { GraphQLError } from 'graphql';
import { GqlArgumentsHost } from '@nestjs/graphql';
import { GraphQLExceptionFilter } from './graphql-exception.filter';
import { BusinessError } from './business.error';
import { AppConfigService } from '../config/config.service';

jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  return { ...actual, GqlArgumentsHost: { create: jest.fn() } };
});

class TestBusinessError extends BusinessError {
  readonly code = 'TEST_ERROR';
  constructor(message: string) {
    super(message);
  }
}

describe('GraphQLExceptionFilter', () => {
  let filter: GraphQLExceptionFilter;
  let config: jest.Mocked<AppConfigService>;

  const createMockHost = (fieldName?: string) => {
    const host = {} as any;
    (GqlArgumentsHost.create as jest.Mock).mockReturnValue({
      getInfo: jest.fn().mockReturnValue(fieldName ? { fieldName } : undefined),
    });
    return host;
  };

  beforeEach(() => {
    config = {
      isProduction: false,
    } as unknown as jest.Mocked<AppConfigService>;

    filter = new GraphQLExceptionFilter(config);
  });

  it('should return GraphQLError with code for BusinessError', () => {
    const host = createMockHost('getUser');
    const exception = new TestBusinessError('Resource not found');

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result.message).toBe('Resource not found');
    expect(result.extensions?.code).toBe('TEST_ERROR');
  });

  it('should pass through existing GraphQLError as-is', () => {
    const host = createMockHost('getUser');
    const exception = new GraphQLError('Validation error', {
      extensions: { code: 'VALIDATION_FAILED' },
    });

    const result = filter.catch(exception, host);

    expect(result).toBe(exception);
    expect(result.message).toBe('Validation error');
  });

  it('should show error details in non-production mode', () => {
    const host = createMockHost('getUser');
    const exception = new Error('Detailed internal error');

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result.message).toBe('Detailed internal error');
    expect(result.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('should hide error details in production mode', () => {
    Object.defineProperty(config, 'isProduction', { value: true });
    filter = new GraphQLExceptionFilter(config);

    const host = createMockHost('getUser');
    const exception = new Error('Secret database credentials exposed');

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result.message).toBe('Internal server error');
    expect(result.message).not.toContain('Secret');
  });

  it('should handle non-Error exceptions in production', () => {
    Object.defineProperty(config, 'isProduction', { value: true });
    filter = new GraphQLExceptionFilter(config);

    const host = createMockHost();
    const exception = 'string exception';

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result.message).toBe('Internal server error');
  });

  it('should handle non-Error exceptions in non-production', () => {
    const host = createMockHost();
    const exception = 42;

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
    expect(result.message).toBe('Internal server error');
    expect(result.extensions?.code).toBe('INTERNAL_SERVER_ERROR');
  });

  it('should handle missing field info gracefully', () => {
    const host = createMockHost(undefined);
    const exception = new Error('some error');

    const result = filter.catch(exception, host);

    expect(result).toBeInstanceOf(GraphQLError);
  });
});
