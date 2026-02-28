import { BusinessError } from './business.error';
import { AuthorizationError } from './authorization.error';

class TestBusinessError extends BusinessError {
  readonly code = 'TEST_CODE';
  constructor(message: string) {
    super(message);
  }
}

describe('BusinessError', () => {
  it('should set the error message', () => {
    const error = new TestBusinessError('Something went wrong');

    expect(error.message).toBe('Something went wrong');
  });

  it('should set the name to the constructor name', () => {
    const error = new TestBusinessError('test');

    expect(error.name).toBe('TestBusinessError');
  });

  it('should be an instance of Error', () => {
    const error = new TestBusinessError('test');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(BusinessError);
  });

  it('should expose the abstract code property', () => {
    const error = new TestBusinessError('test');

    expect(error.code).toBe('TEST_CODE');
  });
});

describe('AuthorizationError', () => {
  it('should have default message "Insufficient permissions"', () => {
    const error = new AuthorizationError();

    expect(error.message).toBe('Insufficient permissions');
  });

  it('should accept a custom message', () => {
    const error = new AuthorizationError('You do not have access');

    expect(error.message).toBe('You do not have access');
  });

  it('should have code FORBIDDEN', () => {
    const error = new AuthorizationError();

    expect(error.code).toBe('FORBIDDEN');
  });

  it('should set the name to AuthorizationError', () => {
    const error = new AuthorizationError();

    expect(error.name).toBe('AuthorizationError');
  });

  it('should be an instance of BusinessError and Error', () => {
    const error = new AuthorizationError();

    expect(error).toBeInstanceOf(BusinessError);
    expect(error).toBeInstanceOf(Error);
  });
});
