import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class ApproveReturnInput {
  @Field(() => String)
  returnRequestId!: string;

  @Field(() => String, { nullable: true })
  adminNotes?: string;
}

export const approveReturnSchema = z.object({
  returnRequestId: z.string().uuid(),
  adminNotes: z.string().max(1000).optional(),
});
