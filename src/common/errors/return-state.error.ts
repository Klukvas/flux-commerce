import { BusinessError } from './business.error.js';

export class ReturnStateError extends BusinessError {
  readonly code = 'RETURN_STATE_ERROR';
  readonly currentStatus: string;
  readonly allowedTransitions: string[];

  constructor(message: string, currentStatus: string, allowedTransitions: string[]) {
    super(message);
    this.currentStatus = currentStatus;
    this.allowedTransitions = allowedTransitions;
  }
}
