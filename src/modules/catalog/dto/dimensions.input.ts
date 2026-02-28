import { InputType, Field, Float } from '@nestjs/graphql';
import { z } from 'zod';
import { DimensionUnitGql } from '../models/dimension-unit.enum.js';

@InputType()
export class DimensionsInput {
  @Field(() => Float)
  length!: number;

  @Field(() => Float)
  width!: number;

  @Field(() => Float)
  height!: number;

  @Field(() => DimensionUnitGql)
  unit!: DimensionUnitGql;
}

export const dimensionsSchema = z.object({
  length: z.number().positive('Length must be positive'),
  width: z.number().positive('Width must be positive'),
  height: z.number().positive('Height must be positive'),
  unit: z.enum(['CM', 'IN']),
});
