import { gql } from 'urql';

export const PAYMENT_INTENT_QUERY = gql`
  query PaymentIntent($orderId: String!) {
    paymentIntent(orderId: $orderId) {
      id
      orderId
      provider
      externalId
      status
      amount
      currencyCode
    }
  }
`;

export const REFUND_PAYMENT_MUTATION = gql`
  mutation RefundPayment($input: ProcessRefundInput!) {
    refundPayment(input: $input) {
      __typename
      ... on RefundPaymentSuccess {
        refund {
          id
          orderId
          amount
          currencyCode
          reason
          status
          processedAt
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlPaymentError {
        message
        code
      }
    }
  }
`;
