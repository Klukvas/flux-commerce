import { InputType, Field } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { z } from 'zod';

@InputType()
export class UpdateSettingInput {
  @Field(() => String)
  key!: string;

  @Field(() => GraphQLJSON)
  value!: unknown;

  @Field(() => String, { nullable: true })
  group?: string;

  @Field(() => Boolean, { nullable: true })
  isPublic?: boolean;
}

export const updateSettingSchema = z.object({
  key: z.string().min(1, 'Key is required').max(255),
  value: z.unknown(),
  group: z.string().min(1).max(100).optional(),
  isPublic: z.boolean().optional(),
});
