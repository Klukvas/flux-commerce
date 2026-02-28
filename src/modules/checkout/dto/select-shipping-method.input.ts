import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SelectShippingMethodInput {
  @Field(() => String)
  checkoutId!: string;

  @Field(() => String)
  shippingMethodId!: string;
}

export const selectShippingMethodSchema = z.object({
  checkoutId: z.string().uuid(),
  shippingMethodId: z.string().uuid(),
});
