import { ObjectType, Field } from '@nestjs/graphql';
import { UserError } from '../errors/user-error.interface.js';

@ObjectType()
export class FieldErrorType {
  @Field(() => String)
  field!: string;

  @Field(() => String)
  message!: string;
}

@ObjectType({ implements: () => UserError })
export class GqlValidationError extends UserError {
  declare code: string;

  @Field(() => [FieldErrorType], { nullable: true })
  fields?: FieldErrorType[];
}

@ObjectType({ implements: () => UserError })
export class GqlNotFoundError extends UserError {
  declare code: string;

  @Field(() => String)
  entity!: string;

  @Field(() => String)
  entityId!: string;
}
