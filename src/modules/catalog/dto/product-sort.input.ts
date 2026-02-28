import { InputType, Field } from '@nestjs/graphql';
import { ProductSortFieldGql } from '../models/product-sort.enum.js';
import { SortDirection } from '../../../common/types/sort-direction.enum.js';

@InputType()
export class ProductSortInput {
  @Field(() => ProductSortFieldGql)
  field!: ProductSortFieldGql;

  @Field(() => SortDirection, { defaultValue: SortDirection.ASC })
  direction!: SortDirection;
}
