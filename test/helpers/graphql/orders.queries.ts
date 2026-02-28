export const ADMIN_ORDERS = `
  query AdminOrders($first: Int, $after: String, $status: OrderStatus) {
    adminOrders(input: { first: $first, after: $after, status: $status }) {
      edges {
        node {
          id
          status
          subtotal
          shippingTotal
          taxTotal
          discountTotal
          grandTotal
          currencyCode
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`;

export const ORDER = `
  query Order($id: String!) {
    order(id: $id) {
      id
      status
      subtotal
      shippingTotal
      taxTotal
      discountTotal
      grandTotal
      currencyCode
    }
  }
`;

export const CANCEL_ORDER = `
  mutation CancelOrder($input: CancelOrderInput!) {
    cancelOrder(input: $input) {
      ... on CancelOrderSuccess {
        __typename
        order {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
      ... on GqlOrderStateError {
        __typename
        message
        code
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
    }
  }
`;
