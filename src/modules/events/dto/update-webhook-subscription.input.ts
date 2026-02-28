import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

export const updateWebhookSubscriptionSchema = z.object({
  id: z.string().uuid('Must be valid UUID'),
  url: z.string().url('Must be a valid URL').optional(),
  eventTypes: z.array(z.string().min(1)).min(1).optional(),
  description: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateWebhookSubscriptionInput = z.infer<typeof updateWebhookSubscriptionSchema>;

@InputType()
export class UpdateWebhookSubscriptionGqlInput {
  @Field(() => String)
  id!: string;

  @Field(() => String, { nullable: true })
  url?: string;

  @Field(() => [String], { nullable: true })
  eventTypes?: string[];

  @Field(() => String, { nullable: true })
  description?: string;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}
