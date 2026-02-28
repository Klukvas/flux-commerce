import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class PriceListModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { nullable: true })
  description?: string | null;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Boolean)
  isDefault!: boolean;

  @Field(() => Int)
  priority!: number;

  @Field(() => Date, { nullable: true })
  startsAt?: Date | null;

  @Field(() => Date, { nullable: true })
  endsAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
