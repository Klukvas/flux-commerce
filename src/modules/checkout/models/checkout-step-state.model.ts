import { ObjectType, Field, ID } from '@nestjs/graphql';
import { CheckoutStep, StepStatus } from '@prisma/client';
import './checkout-enums.js';

@ObjectType()
export class CheckoutStepStateModel {
  @Field(() => ID)
  id!: string;

  @Field(() => CheckoutStep)
  step!: CheckoutStep;

  @Field(() => StepStatus)
  status!: StepStatus;

  @Field(() => Date, { nullable: true })
  completedAt?: Date | null;
}
