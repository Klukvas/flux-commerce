import { ObjectType, Field, ID } from '@nestjs/graphql';
import { OptionValueModel } from './option-value.model.js';

@ObjectType()
export class OptionDefinitionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => [OptionValueModel])
  values!: OptionValueModel[];
}
