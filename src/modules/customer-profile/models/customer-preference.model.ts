import { ObjectType, Field, ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-scalars';

@ObjectType()
export class CustomerPreferenceModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  locale!: string;

  @Field(() => String)
  currencyCode!: string;

  @Field(() => Boolean)
  marketingOptIn!: boolean;

  @Field(() => GraphQLJSON, { nullable: true })
  preferencesJson?: unknown;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
