import { ObjectType, Field, ID, Int, Float } from '@nestjs/graphql';
import { VariantPriceModel } from '../../pricing/models/pricing-payloads.model.js';
import { DimensionsModel } from './dimensions.model.js';
import { MediaAssetModel } from './media-asset.model.js';
import { OptionValueModel } from './option-value.model.js';
import { CategoryModel } from './category.model.js';
import { CollectionModel } from './collection.model.js';
import { GraphQLJSON } from 'graphql-scalars';

/** Lightweight product reference embedded on a variant (avoids circular import with ProductModel). */
@ObjectType('VariantProduct')
export class VariantProductModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => [CategoryModel])
  categories!: CategoryModel[];

  @Field(() => [CollectionModel])
  collections!: CollectionModel[];

  @Field(() => [MediaAssetModel])
  media!: MediaAssetModel[];
}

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

  @Field(() => VariantProductModel, { nullable: true })
  product?: VariantProductModel;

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
