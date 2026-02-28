import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class CurrencyModel {
  @Field(() => ID)
  code!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  symbol!: string;

  @Field(() => Int)
  decimalPlaces!: number;

  @Field(() => Boolean)
  isActive!: boolean;
}
