import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class TaxZoneModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => [String])
  countryCodes!: string[];

  @Field(() => [String])
  stateCodes!: string[];

  @Field(() => String, { nullable: true })
  postalCodePattern?: string | null;
}
