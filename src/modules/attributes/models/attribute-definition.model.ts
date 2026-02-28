import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { AttributeTypeGql } from './attribute-type.enum.js';
import { AttributeOptionModel } from './attribute-option.model.js';

@ObjectType()
export class AttributeDefinitionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  slug!: string;

  @Field(() => AttributeTypeGql)
  type!: AttributeTypeGql;

  @Field(() => Boolean)
  isFilterable!: boolean;

  @Field(() => Boolean)
  isVisible!: boolean;

  @Field(() => Int)
  position!: number;

  @Field(() => [AttributeOptionModel])
  options!: AttributeOptionModel[];

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
