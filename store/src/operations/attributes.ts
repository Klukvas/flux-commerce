import { gql } from 'urql';

export const ATTRIBUTE_DEFINITIONS_QUERY = gql`
  query AttributeDefinitions($page: Int, $limit: Int) {
    attributeDefinitions(page: $page, limit: $limit) {
      definitions {
        id
        name
        slug
        type
        isFilterable
        isVisible
        position
        createdAt
        updatedAt
        options {
          id
          value
          label
          position
        }
      }
      pageInfo {
        page
        limit
        total
        hasNextPage
        hasPreviousPage
      }
    }
  }
`;
