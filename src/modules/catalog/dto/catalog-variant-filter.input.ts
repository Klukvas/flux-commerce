import { InputType, Field, Float, registerEnumType } from '@nestjs/graphql';
import { AttributeFilterInput } from './attribute-filter.input.js';
import { SortDirection } from '../../../common/types/sort-direction.enum.js';

export enum CatalogVariantSortField {
  NAME = 'NAME',
  CREATED_AT = 'CREATED_AT',
}

registerEnumType(CatalogVariantSortField, {
  name: 'CatalogVariantSortField',
  description: 'Fields available for sorting catalog variants',
});

@InputType()
export class CatalogVariantFilterInput {
  @Field(() => String, { nullable: true })
  categorySlug?: string;

  @Field(() => String, { nullable: true })
  collectionSlug?: string;

  @Field(() => Float, { nullable: true })
  minPrice?: number;

  @Field(() => Float, { nullable: true })
  maxPrice?: number;

  @Field(() => String, { nullable: true })
  currency?: string;

  @Field(() => String, { nullable: true })
  search?: string;

  @Field(() => [AttributeFilterInput], { nullable: true })
  attributes?: AttributeFilterInput[];
}

@InputType()
export class CatalogVariantSortInput {
  @Field(() => CatalogVariantSortField)
  field!: CatalogVariantSortField;

  @Field(() => SortDirection, { defaultValue: SortDirection.ASC })
  direction!: SortDirection;
}
