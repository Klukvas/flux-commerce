import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class FinalizeCheckoutInput {
  @Field(() => String)
  checkoutId!: string;

  @Field(() => String, { nullable: true })
  paymentMethodId?: string;

  @Field(() => String, { nullable: true })
  paymentToken?: string;
}

export const finalizeCheckoutSchema = z.object({
  checkoutId: z.string().uuid(),
  paymentMethodId: z.string().optional(),
  paymentToken: z.string().optional(),
});
