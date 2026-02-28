import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class VariantPriceModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Int)
  amount!: number;

  @Field(() => String, { nullable: true })
  priceListId?: string | null;
}
