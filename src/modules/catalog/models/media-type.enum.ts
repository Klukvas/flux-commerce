import { registerEnumType } from '@nestjs/graphql';

export enum MediaTypeGql {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  DOCUMENT = 'DOCUMENT',
}

registerEnumType(MediaTypeGql, {
  name: 'MediaType',
  description: 'Type of media asset',
});
