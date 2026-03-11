import { gql } from 'urql';

export const EVENT_LOGS_QUERY = gql`
  query EventLogs($input: ListEventLogsInput!) {
    eventLogs(input: $input) {
      edges {
        node {
          id
          eventType
          aggregateType
          aggregateId
          actorType
          actorId
          payload
          createdAt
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
