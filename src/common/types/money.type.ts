import { ObjectType, Field, Int } from '@nestjs/graphql';

@ObjectType()
export class Money {
  @Field(() => Int)
  amount!: number;

  @Field(() => String)
  currency!: string;
}
