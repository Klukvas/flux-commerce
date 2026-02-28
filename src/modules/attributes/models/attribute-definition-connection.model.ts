import { ObjectType, Field } from '@nestjs/graphql';
import { PageInfo } from '../../../common/types/page-info.type.js';
import { AttributeDefinitionModel } from './attribute-definition.model.js';

@ObjectType()
export class AttributeDefinitionConnection {
  @Field(() => [AttributeDefinitionModel])
  definitions!: AttributeDefinitionModel[];

  @Field(() => PageInfo)
  pageInfo!: PageInfo;
}
