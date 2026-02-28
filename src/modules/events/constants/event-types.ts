export const EVENT_TYPES = {
  ORDER_PLACED: 'order.placed',
  PAYMENT_CAPTURED: 'payment.captured',
  PAYMENT_FAILED: 'payment.failed',
  INVENTORY_LOW_STOCK: 'inventory.low_stock',
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];
