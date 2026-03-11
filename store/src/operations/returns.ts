import { gql } from 'urql';

export const RETURN_REQUESTS_QUERY = gql`
  query CustomerReturnRequests($first: Int, $after: String, $status: ReturnRequestStatus) {
    returnRequests(first: $first, after: $after, status: $status) {
      totalCount
      edges {
        cursor
        node {
          id
          orderId
          customerId
          status
          reason
          refundAmount
          currencyCode
          createdAt
          updatedAt
          items {
            id
            returnRequestId
            orderItemId
            quantity
            reason
            note
            condition
            createdAt
            updatedAt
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

export const RETURN_REQUEST_DETAIL_QUERY = gql`
  query ReturnRequestDetail($id: String!) {
    returnRequest(id: $id) {
      id
      orderId
      customerId
      status
      reason
      adminNotes
      refundAmount
      currencyCode
      createdAt
      updatedAt
      items {
        id
        returnRequestId
        orderItemId
        quantity
        reason
        note
        condition
        createdAt
        updatedAt
      }
      shipment {
        id
        returnRequestId
        carrier
        trackingNumber
        shippedAt
        receivedAt
        createdAt
        updatedAt
      }
    }
  }
`;

export const CREATE_RETURN_REQUEST_MUTATION = gql`
  mutation CreateReturnRequest($input: CreateReturnRequestInput!) {
    createReturnRequest(input: $input) {
      __typename
      ... on CreateReturnRequestSuccess {
        returnRequest {
          id
          status
          reason
          orderId
          createdAt
        }
      }
      ... on GqlNotFoundError {
        message
        entity
        entityId
      }
      ... on GqlValidationError {
        message
        code
        fields {
          field
          message
        }
      }
    }
  }
`;

export const RECORD_RETURN_SHIPMENT_MUTATION = gql`
  mutation RecordReturnShipment($input: RecordShipmentInput!) {
    recordReturnShipment(input: $input) {
      __typename
      ... on RecordReturnShipmentSuccess {
        returnRequest {
          id
          status
          shipment {
            id
            carrier
            trackingNumber
            shippedAt
          }
        }
      }
      ... on GqlNotFoundError {
        message
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        currentStatus
        allowedTransitions
      }
      ... on GqlValidationError {
        message
        code
        fields {
          field
          message
        }
      }
    }
  }
`;
