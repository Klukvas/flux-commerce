import { InputType, Field } from '@nestjs/graphql';
import { z } from 'zod';

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

/** Derive safe file extension from the validated MIME type (never from user input). */
export const MIME_TO_EXTENSION: Readonly<Record<AllowedMimeType, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'application/pdf': 'pdf',
};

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
  mimeType: z.enum(ALLOWED_MIME_TYPES, {
    error: `Unsupported file type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
  }),
  productId: z.string().optional(),
  variantId: z.string().optional(),
});
