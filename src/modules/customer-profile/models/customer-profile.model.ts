import { ObjectType, Field, ID } from '@nestjs/graphql';
import { CustomerAddressModel } from './customer-address.model.js';
import { CustomerPreferenceModel } from './customer-preference.model.js';

@ObjectType()
export class CustomerProfileModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String)
  firstName!: string;

  @Field(() => String)
  lastName!: string;

  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => [CustomerAddressModel])
  addresses!: CustomerAddressModel[];

  @Field(() => CustomerPreferenceModel, { nullable: true })
  preferences?: CustomerPreferenceModel | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
