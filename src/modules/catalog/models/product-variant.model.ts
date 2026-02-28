import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';
import { VariantPriceModel } from './variant-price.model.js';
import { DimensionsModel } from './dimensions.model.js';
import { MediaAssetModel } from './media-asset.model.js';
import { OptionValueModel } from './option-value.model.js';
import { GraphQLJSON } from 'graphql-scalars';

@ObjectType()
export class ProductVariantModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  sku!: string;

  @Field(() => String)
  name!: string;

  @Field(() => Float, { nullable: true })
  weight?: number | null;

  @Field(() => DimensionsModel, { nullable: true })
  dimensions?: DimensionsModel | null;

  @Field(() => Int)
  position!: number;

  @Field(() => [VariantPriceModel])
  prices!: VariantPriceModel[];

  @Field(() => [MediaAssetModel])
  media!: MediaAssetModel[];

  @Field(() => [OptionValueModel])
  optionValues!: OptionValueModel[];

  @Field(() => [VariantAttributeValueModel])
  attributeValues!: VariantAttributeValueModel[];

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType()
export class VariantAttributeValueModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  attributeDefinitionId!: string;

  @Field(() => GraphQLJSON)
  value!: unknown;
}
