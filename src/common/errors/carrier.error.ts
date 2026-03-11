import { BusinessError } from './business.error.js';

export class CarrierError extends BusinessError {
  readonly code = 'CARRIER_ERROR';
}
