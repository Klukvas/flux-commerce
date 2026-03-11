import { ObjectType, Field, ID } from '@nestjs/graphql';
import { ProductModel } from './product.model.js';

@ObjectType()
export class CollectionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => [ProductModel], { nullable: true })
  products?: ProductModel[];

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
