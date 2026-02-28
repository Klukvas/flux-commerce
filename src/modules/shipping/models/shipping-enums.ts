import { registerEnumType } from '@nestjs/graphql';
import { FulfillmentStatus } from '@prisma/client';

registerEnumType(FulfillmentStatus, { name: 'FulfillmentStatus' });

export { FulfillmentStatus };
