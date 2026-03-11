import { InputType, Field, Int, Float } from '@nestjs/graphql';
import { z } from 'zod';

@InputType()
export class SearchCitiesInput {
  @Field(() => String)
  carrier!: string;

  @Field(() => String)
  query!: string;
}

export const searchCitiesSchema = z.object({
  carrier: z.string().min(1),
  query: z.string().min(1).max(100),
});

@InputType()
export class SearchWarehousesInput {
  @Field(() => String)
  carrier!: string;

  @Field(() => String)
  cityRef!: string;

  @Field(() => String, { nullable: true })
  query?: string;
}

export const searchWarehousesSchema = z.object({
  carrier: z.string().min(1),
  cityRef: z.string().min(1),
  query: z.string().max(100).optional(),
});

@InputType()
export class GetCarrierRatesInput {
  @Field(() => String)
  carrier!: string;

  @Field(() => String)
  citySenderRef!: string;

  @Field(() => String)
  cityRecipientRef!: string;

  @Field(() => Float)
  weight!: number;

  @Field(() => Int)
  cost!: number;

  @Field(() => Int, { nullable: true })
  seatsAmount?: number;
}

export const getCarrierRatesSchema = z.object({
  carrier: z.string().min(1),
  citySenderRef: z.string().min(1),
  cityRecipientRef: z.string().min(1),
  weight: z.number().positive(),
  cost: z.number().int().nonnegative(),
  seatsAmount: z.number().int().positive().optional(),
});

@InputType()
export class CreateShipmentInput {
  @Field(() => String)
  carrier!: string;

  @Field(() => String, { nullable: true })
  senderRef?: string;

  @Field(() => String)
  recipientName!: string;

  @Field(() => String)
  recipientPhone!: string;

  @Field(() => String)
  cityRecipientRef!: string;

  @Field(() => String)
  warehouseRecipientRef!: string;

  @Field(() => Float)
  weight!: number;

  @Field(() => Int)
  cost!: number;

  @Field(() => String)
  description!: string;

  @Field(() => String)
  payerType!: string;
}

export const createShipmentSchema = z.object({
  carrier: z.string().min(1),
  senderRef: z.string().optional(),
  recipientName: z.string().min(1).max(200),
  recipientPhone: z.string().min(10).max(20),
  cityRecipientRef: z.string().min(1),
  warehouseRecipientRef: z.string().min(1),
  weight: z.number().positive(),
  cost: z.number().int().nonnegative(),
  description: z.string().min(1).max(500),
  payerType: z.enum(['Sender', 'Recipient']),
});
