import { registerEnumType } from '@nestjs/graphql';
import {
  ReturnRequestStatus,
  ReturnItemReason,
  ReturnItemCondition,
  ExchangeStatus,
} from '@prisma/client';

registerEnumType(ReturnRequestStatus, { name: 'ReturnRequestStatus' });
registerEnumType(ReturnItemReason, { name: 'ReturnItemReason' });
registerEnumType(ReturnItemCondition, { name: 'ReturnItemCondition' });
registerEnumType(ExchangeStatus, { name: 'ExchangeStatus' });

export { ReturnRequestStatus, ReturnItemReason, ReturnItemCondition, ExchangeStatus };
