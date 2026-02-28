import { ObjectType, Field, ID } from '@nestjs/graphql';
import { PermissionModel } from './permission.model.js';

@ObjectType()
export class RoleModel {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => [PermissionModel])
  permissions!: PermissionModel[];
}
