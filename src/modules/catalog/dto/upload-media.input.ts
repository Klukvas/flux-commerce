import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class RequestMediaUploadInput {
  @Field(() => String)
  fileName!: string;

  @Field(() => String)
  mimeType!: string;

  @Field(() => String, { nullable: true })
  productId?: string;

  @Field(() => String, { nullable: true })
  variantId?: string;
}

export const requestMediaUploadSchema = z.object({
  fileName: z.string().min(1, 'File name is required').max(255),
  mimeType: z
    .string()
    .min(1, 'MIME type is required')
    .regex(/^[\w-]+\/[\w.+-]+$/, 'Invalid MIME type'),
  productId: z.string().optional(),
  variantId: z.string().optional(),
});
