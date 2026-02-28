import { ObjectType, Field, ID } from '@nestjs/graphql';
import { RoleModel } from './role.model.js';

@ObjectType()
export class AdminUserModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String)
  firstName!: string;

  @Field(() => String)
  lastName!: string;

  @Field(() => [RoleModel])
  roles!: RoleModel[];

  @Field(() => Date)
  createdAt!: Date;
}
