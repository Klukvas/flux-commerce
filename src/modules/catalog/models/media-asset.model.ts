import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { MediaTypeGql } from './media-type.enum.js';

@ObjectType()
export class MediaAssetModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  url!: string;

  @Field(() => String, { nullable: true })
  altText?: string | null;

  @Field(() => String)
  mimeType!: string;

  @Field(() => Int, { nullable: true })
  width?: number | null;

  @Field(() => Int, { nullable: true })
  height?: number | null;

  @Field(() => Int, { nullable: true })
  fileSize?: number | null;

  @Field(() => Int)
  position!: number;

  @Field(() => MediaTypeGql)
  type!: MediaTypeGql;

  @Field(() => Date)
  createdAt!: Date;
}
