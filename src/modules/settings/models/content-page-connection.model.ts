import { ObjectType, Field } from '@nestjs/graphql';
import { ContentPageModel } from './content-page.model.js';
import { PageInfo } from '../../../common/types/page-info.type.js';

@ObjectType()
export class ContentPageConnection {
  @Field(() => [ContentPageModel])
  pages!: ContentPageModel[];

  @Field(() => PageInfo)
  pageInfo!: PageInfo;
}
