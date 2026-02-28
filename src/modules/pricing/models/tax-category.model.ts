import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class TaxCategoryModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => Boolean)
  isDefault!: boolean;
}
