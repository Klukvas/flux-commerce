import { BusinessError } from './business.error.js';

export class SalesChannelError extends BusinessError {
  readonly code = 'SALES_CHANNEL_ERROR';
}
