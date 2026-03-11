import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class ReturnShipmentModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  returnRequestId!: string;

  @Field(() => String)
  carrier!: string;

  @Field(() => String)
  trackingNumber!: string;

  @Field(() => Date, { nullable: true })
  shippedAt?: Date | null;

  @Field(() => Date, { nullable: true })
  receivedAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
