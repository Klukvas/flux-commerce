import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { InventoryMovementTypeGql } from './inventory-enums.js';

@ObjectType()
export class InventoryMovementModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  stockLevelId!: string;

  @Field(() => InventoryMovementTypeGql)
  type!: InventoryMovementTypeGql;

  @Field(() => Int)
  quantity!: number;

  @Field(() => String, { nullable: true })
  referenceType?: string | null;

  @Field(() => String, { nullable: true })
  referenceId?: string | null;

  @Field(() => String, { nullable: true })
  note?: string | null;

  @Field(() => String, { nullable: true })
  createdBy?: string | null;

  @Field(() => Date)
  createdAt!: Date;
}
