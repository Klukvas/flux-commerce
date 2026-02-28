import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class PermissionModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  key!: string;
}
