import { ObjectType, Field, ID, Float, Int } from '@nestjs/graphql';

@ObjectType()
export class TaxRateModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  taxCategoryId!: string;

  @Field(() => String)
  taxZoneId!: string;

  @Field(() => String)
  name!: string;

  @Field(() => Float)
  rate!: number;

  @Field(() => Boolean)
  isCompound!: boolean;

  @Field(() => Int)
  priority!: number;
}
