import { ObjectType, Field, ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';
import { ProductStatusGql } from './product-status.enum.js';
import { ProductVariantModel } from './product-variant.model.js';
import { CategoryModel } from './category.model.js';
import { CollectionModel } from './collection.model.js';
import { MediaAssetModel } from './media-asset.model.js';
import { OptionDefinitionModel } from './option-definition.model.js';
import { PriceRangeModel } from './price-range.model.js';

@ObjectType()
export class ProductModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String, { nullable: true })
  shortDescription?: string | null;

  @Field(() => ProductStatusGql)
  status!: ProductStatusGql;

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: unknown;

  @Field(() => String, { nullable: true })
  metaTitle?: string | null;

  @Field(() => String, { nullable: true })
  metaDescription?: string | null;

  @Field(() => String, { nullable: true })
  ogImageUrl?: string | null;

  @Field(() => [ProductVariantModel])
  variants!: ProductVariantModel[];

  @Field(() => [CategoryModel])
  categories!: CategoryModel[];

  @Field(() => [CollectionModel])
  collections!: CollectionModel[];

  @Field(() => [MediaAssetModel])
  media!: MediaAssetModel[];

  @Field(() => [OptionDefinitionModel])
  optionDefinitions!: OptionDefinitionModel[];

  @Field(() => [ProductAttributeValueModel])
  attributeValues!: ProductAttributeValueModel[];

  @Field(() => PriceRangeModel, { nullable: true })
  priceRange?: PriceRangeModel | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType()
export class ProductAttributeValueModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  attributeDefinitionId!: string;

  @Field(() => GraphQLJSON)
  value!: unknown;

  @Field(() => Boolean)
  isRequired!: boolean;
}
