import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

export const createWebhookSubscriptionSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  eventTypes: z.array(z.string().min(1)).min(1, 'At least one event type is required'),
  description: z.string().max(500).optional(),
});

export type CreateWebhookSubscriptionInput = z.infer<typeof createWebhookSubscriptionSchema>;

@InputType()
export class CreateWebhookSubscriptionGqlInput {
  @Field(() => String)
  url!: string;

  @Field(() => [String])
  eventTypes!: string[];

  @Field(() => String, { nullable: true })
  description?: string;
}
