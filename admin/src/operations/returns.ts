import { gql } from 'urql';

export const ADMIN_RETURNS_QUERY = gql`
  query AdminReturnRequests($input: ListReturnsInput!) {
    adminReturnRequests(input: $input) {
      edges {
        node {
          id
          orderId
          status
          reason
          adminNotes
          refundAmount
          currencyCode
          items {
            id
            orderItemId
            quantity
            reason
            condition
            note
          }
          shipment {
            id
            carrier
            trackingNumber
            shippedAt
            receivedAt
          }
          createdAt
          updatedAt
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

export const ADMIN_RETURN_QUERY = gql`
  query AdminReturnRequest($id: String!) {
    adminReturnRequest(id: $id) {
      id
      orderId
      customerId
      status
      reason
      adminNotes
      refundAmount
      currencyCode
      items {
        id
        returnRequestId
        orderItemId
        quantity
        reason
        condition
        note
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
      createdAt
      updatedAt
    }
  }
`;

export const APPROVE_RETURN_MUTATION = gql`
  mutation ApproveReturn($input: ApproveReturnInput!) {
    approveReturn(input: $input) {
      __typename
      ... on ApproveReturnSuccess {
        returnRequest {
          id
          status
          adminNotes
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;

export const REJECT_RETURN_MUTATION = gql`
  mutation RejectReturn($input: RejectReturnInput!) {
    rejectReturn(input: $input) {
      __typename
      ... on RejectReturnSuccess {
        returnRequest {
          id
          status
          adminNotes
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;

export const RECEIVE_RETURN_MUTATION = gql`
  mutation ReceiveReturn($returnRequestId: String!) {
    receiveReturn(returnRequestId: $returnRequestId) {
      __typename
      ... on ReceiveReturnSuccess {
        returnRequest {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;

export const START_INSPECTION_MUTATION = gql`
  mutation StartReturnInspection($returnRequestId: String!) {
    startReturnInspection(returnRequestId: $returnRequestId) {
      __typename
      ... on ReceiveReturnSuccess {
        returnRequest {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;

export const COMPLETE_INSPECTION_MUTATION = gql`
  mutation CompleteReturnInspection($input: CompleteInspectionInput!) {
    completeReturnInspection(input: $input) {
      __typename
      ... on CompleteInspectionSuccess {
        returnRequest {
          id
          status
          refundAmount
          adminNotes
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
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
      ... on GqlPaymentError {
        message
        code
      }
    }
  }
`;

export const CANCEL_RETURN_MUTATION = gql`
  mutation CancelReturn($returnRequestId: String!, $reason: String) {
    cancelReturn(returnRequestId: $returnRequestId, reason: $reason) {
      __typename
      ... on CancelReturnSuccess {
        returnRequest {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlReturnStateError {
        message
        code
        currentStatus
        allowedTransitions
      }
    }
  }
`;
