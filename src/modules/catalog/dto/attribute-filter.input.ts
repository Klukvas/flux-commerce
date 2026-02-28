import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class AttributeFilterInput {
  @Field(() => String)
  slug!: string;

  @Field(() => [String])
  values!: string[];
}
