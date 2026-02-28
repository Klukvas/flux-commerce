import { ObjectType, Field, ID } from '@nestjs/graphql';
import { StockLevelModel } from './stock-level.model.js';

@ObjectType()
export class InventoryItemModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  variantId!: string;

  @Field(() => Boolean)
  trackInventory!: boolean;

  @Field(() => Boolean)
  allowBackorder!: boolean;

  @Field(() => [StockLevelModel], { nullable: true })
  stockLevels?: StockLevelModel[];
}
