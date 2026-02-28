import { BusinessError } from './business.error.js';

export class PaymentError extends BusinessError {
  readonly code = 'PAYMENT_ERROR';
}
