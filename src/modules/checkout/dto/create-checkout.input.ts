import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class CreateCheckoutInput {
  @Field(() => String)
  cartId!: string;
}

export const createCheckoutSchema = z.object({
  cartId: z.string().uuid(),
});
