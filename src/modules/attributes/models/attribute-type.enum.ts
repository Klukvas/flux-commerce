import { registerEnumType } from '@nestjs/graphql';

export enum AttributeTypeGql {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  BOOLEAN = 'BOOLEAN',
  SELECT = 'SELECT',
  MULTI_SELECT = 'MULTI_SELECT',
  DATE = 'DATE',
  COLOR = 'COLOR',
}

registerEnumType(AttributeTypeGql, {
  name: 'AttributeType',
  description: 'Type of attribute value',
});
