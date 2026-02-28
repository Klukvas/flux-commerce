import { BusinessError } from './business.error.js';

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

export class ValidationError extends BusinessError {
  readonly code = 'VALIDATION_ERROR';
  readonly fields: readonly FieldError[];

  constructor(fields: readonly FieldError[]) {
    super('Validation failed');
    this.fields = fields;
  }
}
