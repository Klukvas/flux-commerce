import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { ProductStatusGql } from './product-status.enum.js';
import { ProductVariantModel } from './product-variant.model.js';

@ObjectType()
export class BundlePriceModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;
}

@ObjectType()
export class BundleItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => ProductVariantModel)
  variant!: ProductVariantModel;

  @Field(() => Int)
  quantity!: number;

  @Field(() => Int)
  position!: number;
}

@ObjectType()
export class BundleModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => ProductStatusGql)
  status!: ProductStatusGql;

  @Field(() => [BundleItemModel])
  items!: BundleItemModel[];

  @Field(() => [BundlePriceModel])
  prices!: BundlePriceModel[];

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
