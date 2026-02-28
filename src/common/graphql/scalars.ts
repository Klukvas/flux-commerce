import {
  DateTimeResolver,
  EmailAddressResolver,
  URLResolver,
  CurrencyResolver,
  UUIDResolver,
  JSONResolver,
} from 'graphql-scalars';

export const customScalars = {
  DateTime: DateTimeResolver,
  EmailAddress: EmailAddressResolver,
  URL: URLResolver,
  Currency: CurrencyResolver,
  UUID: UUIDResolver,
  JSON: JSONResolver,
};
