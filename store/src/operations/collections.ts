import { gql } from 'urql';

export const COLLECTIONS_QUERY = gql`
  query Collections($first: Int, $after: String) {
    collections(first: $first, after: $after) {
      totalCount
      edges {
        cursor
        node {
          id
          name
          slug
          description
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        endCursor
        startCursor
      }
    }
  }
`;

export const COLLECTION_QUERY = gql`
  query Collection($slug: String!) {
    collection(slug: $slug) {
      id
      name
      slug
      description
      createdAt
      updatedAt
    }
  }
`;
