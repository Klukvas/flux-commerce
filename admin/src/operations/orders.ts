import { gql } from 'urql';

export const ADMIN_ORDERS_QUERY = gql`
  query AdminOrders($input: ListOrdersInput!) {
    adminOrders(input: $input) {
      edges {
        node {
          id
          number
          status
          grandTotal
          currencyCode
          email
          shippingAddress {
            firstName
            lastName
          }
          placedAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      totalCount
    }
  }
`;

export const ADMIN_ORDER_QUERY = gql`
  query AdminOrder($id: String!) {
    adminOrder(id: $id) {
      id
      number
      status
      grandTotal
      subtotal
      taxTotal
      shippingTotal
      discountTotal
      currencyCode
      email
      customerId
      shippingAddress {
        firstName
        lastName
        line1
        line2
        city
        state
        postalCode
        countryCode
      }
      billingAddress {
        firstName
        lastName
        line1
        line2
        city
        state
        postalCode
        countryCode
      }
      items {
        id
        productName
        variantName
        sku
        quantity
        unitPrice
        lineTotal
      }
      notes
      placedAt
    }
  }
`;

export const CANCEL_ORDER_MUTATION = gql`
  mutation CancelOrder($input: CancelOrderInput!) {
    cancelOrder(input: $input) {
      __typename
      ... on CancelOrderSuccess {
        order {
          id
          status
        }
      }
      ... on GqlValidationError {
        message
        code
        fields {
          field
          message
        }
      }
      ... on GqlOrderStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;
