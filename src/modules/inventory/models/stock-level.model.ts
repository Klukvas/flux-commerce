import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType()
export class StockLevelModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  inventoryItemId!: string;

  @Field(() => String)
  warehouseId!: string;

  @Field(() => Int)
  onHand!: number;

  @Field(() => Int)
  reserved!: number;

  @Field(() => Int)
  available!: number;
}
