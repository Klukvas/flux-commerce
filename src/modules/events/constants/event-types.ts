export const EVENT_TYPES = {
  ORDER_PLACED: 'order.placed',
  PAYMENT_CAPTURED: 'payment.captured',
  PAYMENT_FAILED: 'payment.failed',
  INVENTORY_LOW_STOCK: 'inventory.low_stock',
  RETURN_REQUESTED: 'return.requested',
  RETURN_APPROVED: 'return.approved',
  RETURN_SHIPPED: 'return.shipped',
  RETURN_RECEIVED: 'return.received',
  RETURN_INSPECTED: 'return.inspected',
  RETURN_CLOSED: 'return.closed',
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];
