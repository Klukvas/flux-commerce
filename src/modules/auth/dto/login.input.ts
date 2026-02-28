import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class LoginInput {
  @Field(() => String)
  email!: string;

  @Field(() => String)
  password!: string;
}

export const loginSchema = z.object({
  email: z.email('Invalid email address').transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});
