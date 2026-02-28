import { ObjectType, Field, Float } from '@nestjs/graphql';
import { DimensionUnitGql } from './dimension-unit.enum.js';

@ObjectType()
export class DimensionsModel {
  @Field(() => Float)
  length!: number;

  @Field(() => Float)
  width!: number;

  @Field(() => Float)
  height!: number;

  @Field(() => DimensionUnitGql)
  unit!: DimensionUnitGql;
}
