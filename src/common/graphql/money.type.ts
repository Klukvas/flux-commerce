import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class MoneyType {
  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currencyCode!: string;
}
