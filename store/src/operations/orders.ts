import { gql } from 'urql';

export const ORDERS_QUERY = gql`
  query CustomerOrders($first: Int, $after: String, $status: OrderStatus) {
    orders(first: $first, after: $after, status: $status) {
      totalCount
      edges {
        cursor
        node {
          id
          number
          status
          grandTotal
          currencyCode
          placedAt
          items {
            id
            productName
            variantName
            sku
            quantity
            unitPrice
            lineTotal
          }
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
    }
  }
`;

export const ORDER_DETAIL_QUERY = gql`
  query OrderDetail($id: String!) {
    order(id: $id) {
      id
      number
      status
      email
      customerId
      currencyCode
      subtotal
      shippingTotal
      taxTotal
      discountTotal
      grandTotal
      placedAt
      shippingMethodName
      notes
      metadata
      shippingAddress {
        id
        firstName
        lastName
        line1
        line2
        city
        state
        postalCode
        countryCode
        phone
        company
      }
      billingAddress {
        id
        firstName
        lastName
        line1
        line2
        city
        state
        postalCode
        countryCode
        phone
        company
      }
      items {
        id
        orderId
        variantId
        productName
        variantName
        sku
        quantity
        unitPrice
        discountAmount
        taxAmount
        lineTotal
      }
      statusHistory {
        id
        orderId
        fromStatus
        toStatus
        changedBy
        note
        createdAt
      }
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
      ... on GqlNotFoundError {
        message
        entity
        entityId
      }
      ... on GqlOrderStateError {
        message
        currentStatus
        allowedTransitions
      }
      ... on GqlValidationError {
        message
        fields {
          field
          message
        }
      }
    }
  }
`;
