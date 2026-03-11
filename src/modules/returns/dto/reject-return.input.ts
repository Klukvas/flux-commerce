import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class RejectReturnInput {
  @Field(() => String)
  returnRequestId!: string;

  @Field(() => String)
  adminNotes!: string;
}

export const rejectReturnSchema = z.object({
  returnRequestId: z.string().uuid(),
  adminNotes: z.string().min(1, 'Rejection reason is required').max(1000),
});
