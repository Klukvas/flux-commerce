import { BusinessError } from './business.error.js';

export type CheckoutErrorReason =
  | 'CART_EMPTY'
  | 'INCOMPLETE_STEPS'
  | 'PAYMENT_FAILED'
  | 'INSUFFICIENT_STOCK'
  | 'PRICE_CHANGED'
  | 'SHIPPING_UNAVAILABLE';

export class CheckoutError extends BusinessError {
  readonly code = 'CHECKOUT_ERROR';
  readonly reason: CheckoutErrorReason;

  constructor(message: string, reason: CheckoutErrorReason) {
    super(message);
    this.reason = reason;
  }
}
