import { gql } from 'urql';

export const SEARCH_PRODUCTS_QUERY = gql`
  query SearchProducts($input: SearchProductsInput!) {
    searchProducts(input: $input) {
      ... on SearchProductsSuccess {
        result {
          hits {
            id
            title
            slug
            description
            imageUrl
            price
            score
          }
          totalHits
          query
          processingTimeMs
          facetDistribution
        }
      }
      ... on GqlValidationError {
        code
        message
        fields {
          field
          message
        }
      }
    }
  }
`;
