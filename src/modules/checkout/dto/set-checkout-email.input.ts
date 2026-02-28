import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SetCheckoutEmailInput {
  @Field(() => String)
  checkoutId!: string;

  @Field(() => String)
  email!: string;
}

export const setCheckoutEmailSchema = z.object({
  checkoutId: z.string().uuid(),
  email: z.string().email(),
});
