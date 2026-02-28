import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SearchFilterInput {
  @Field(() => String)
  field!: string;

  @Field(() => [String])
  values!: string[];
}

export const searchFilterSchema = z.object({
  field: z.string().min(1, 'Filter field is required'),
  values: z
    .array(z.string().min(1))
    .min(1, 'At least one filter value is required'),
});
