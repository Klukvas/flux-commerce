import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class RecordShipmentInput {
  @Field(() => String)
  returnRequestId!: string;

  @Field(() => String)
  carrier!: string;

  @Field(() => String)
  trackingNumber!: string;
}

export const recordShipmentSchema = z.object({
  returnRequestId: z.string().uuid(),
  carrier: z.string().min(1, 'Carrier is required').max(100),
  trackingNumber: z.string().min(1, 'Tracking number is required').max(200),
});
