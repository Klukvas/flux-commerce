import { registerEnumType } from '@nestjs/graphql';
import {
  PaymentIntentStatus,
  PaymentTransactionType,
  PaymentTransactionStatus,
  RefundStatus,
  PaymentWebhookLogStatus,
} from '@prisma/client';

registerEnumType(PaymentIntentStatus, { name: 'PaymentIntentStatus' });
registerEnumType(PaymentTransactionType, { name: 'PaymentTransactionType' });
registerEnumType(PaymentTransactionStatus, { name: 'PaymentTransactionStatus' });
registerEnumType(RefundStatus, { name: 'RefundStatus' });
registerEnumType(PaymentWebhookLogStatus, { name: 'PaymentWebhookLogStatus' });

export {
  PaymentIntentStatus,
  PaymentTransactionType,
  PaymentTransactionStatus,
  RefundStatus,
  PaymentWebhookLogStatus,
};
