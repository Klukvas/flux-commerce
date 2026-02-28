import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class AttributeOptionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  label!: string;

  @Field(() => String)
  value!: string;

  @Field(() => Int)
  position!: number;
}
