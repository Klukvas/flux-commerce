import { BusinessError } from './business.error.js';

export type CouponErrorReason =
  | 'INVALID'
  | 'EXPIRED'
  | 'USAGE_LIMIT_REACHED'
  | 'MINIMUM_NOT_MET'
  | 'NOT_APPLICABLE';

export class CouponError extends BusinessError {
  readonly code = 'COUPON_ERROR';
  readonly reason: CouponErrorReason;

  constructor(message: string, reason: CouponErrorReason) {
    super(message);
    this.reason = reason;
  }
}
