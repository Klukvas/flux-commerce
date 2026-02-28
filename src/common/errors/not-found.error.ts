import { BusinessError } from './business.error.js';

export class NotFoundError extends BusinessError {
  readonly code = 'NOT_FOUND';
  readonly entity: string;
  readonly entityId: string;

  constructor(entity: string, entityId: string) {
    super(`${entity} with id ${entityId} not found`);
    this.entity = entity;
    this.entityId = entityId;
  }
}
