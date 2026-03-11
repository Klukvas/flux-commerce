import { DateTimeResolver, JSONResolver } from 'graphql-scalars';

export const customScalars = {
  DateTime: DateTimeResolver,
  JSON: JSONResolver,
};
