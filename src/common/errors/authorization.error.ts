import { BusinessError } from './business.error.js';

export class AuthorizationError extends BusinessError {
  readonly code = 'FORBIDDEN';

  constructor(message = 'Insufficient permissions') {
    super(message);
  }
}
