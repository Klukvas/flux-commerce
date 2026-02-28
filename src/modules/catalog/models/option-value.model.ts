import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class OptionValueModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  value!: string;
}
