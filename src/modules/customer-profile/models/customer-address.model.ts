import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class CustomerAddressModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String, { nullable: true })
  label?: string | null;

  @Field(() => String)
  firstName!: string;

  @Field(() => String)
  lastName!: string;

  @Field(() => String, { nullable: true })
  company?: string | null;

  @Field(() => String)
  line1!: string;

  @Field(() => String, { nullable: true })
  line2?: string | null;

  @Field(() => String)
  city!: string;

  @Field(() => String, { nullable: true })
  state?: string | null;

  @Field(() => String)
  postalCode!: string;

  @Field(() => String)
  countryCode!: string;

  @Field(() => String, { nullable: true })
  phone?: string | null;

  @Field(() => Boolean)
  isDefaultShipping!: boolean;

  @Field(() => Boolean)
  isDefaultBilling!: boolean;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}
