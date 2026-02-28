import { InterfaceType, Field } from '@nestjs/graphql';

@InterfaceType()
export abstract class UserError {
  @Field(() => String)
  message!: string;

  @Field(() => String)
  code!: string;
}
