import { ObjectType, Field } from '@nestjs/graphql';
import { Money } from '../../../common/types/money.type.js';

@ObjectType()
export class PriceRangeModel {
  @Field(() => Money)
  min!: Money;

  @Field(() => Money)
  max!: Money;
}
