import { BusinessError } from './business.error.js';

export class InsufficientStockError extends BusinessError {
  readonly code = 'INSUFFICIENT_STOCK';
  readonly variantId: string;
  readonly requested: number;
  readonly available: number;

  constructor(variantId: string, requested: number, available: number) {
    super(
      `Insufficient stock for variant ${variantId}: requested ${requested}, available ${available}`,
    );
    this.variantId = variantId;
    this.requested = requested;
    this.available = available;
  }
}
