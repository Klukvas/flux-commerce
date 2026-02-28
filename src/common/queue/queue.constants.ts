export const QUEUE_NAMES = {
  EVENTS_OUTBOX: 'events-outbox',
  WEBHOOK_DELIVERY: 'webhook-delivery',
  EMAIL: 'email',
  SEARCH_INDEXING: 'search-indexing',
  MEDIA_PROCESSING: 'media-processing',
  ANALYTICS: 'analytics',
  CLEANUP: 'cleanup',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
