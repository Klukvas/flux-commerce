import { ObjectType, Field } from '@nestjs/graphql';
import { ProductModel } from './product.model.js';

@ObjectType()
export class ProductEdge {
  @Field(() => ProductModel)
  node!: ProductModel;

  @Field(() => String)
  cursor!: string;
}
