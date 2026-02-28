import { BusinessError } from './business.error.js';

export class OrderStateError extends BusinessError {
  readonly code = 'ORDER_STATE_ERROR';
  readonly currentStatus: string;
  readonly allowedTransitions: string[];

  constructor(message: string, currentStatus: string, allowedTransitions: string[]) {
    super(message);
    this.currentStatus = currentStatus;
    this.allowedTransitions = allowedTransitions;
  }
}
