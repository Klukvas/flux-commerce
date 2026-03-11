import { gql } from 'urql';

export const BUNDLES_QUERY = gql`
  query Bundles($first: Int, $after: String) {
    bundles(first: $first, after: $after) {
      edges {
        node {
          id
          name
          slug
          description
          status
          items {
            id
            quantity
            position
            variant {
              id
              sku
              name
              product {
                id
                name
              }
            }
          }
          prices {
            id
            currencyCode
            amount
          }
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

export const BUNDLE_QUERY = gql`
  query Bundle($id: String!) {
    bundle(id: $id) {
      id
      name
      slug
      description
      status
      items {
        id
        quantity
        position
        variant {
          id
          sku
          name
          product {
            id
            name
          }
          prices {
            currencyCode
            amount
          }
        }
      }
      prices {
        id
        currencyCode
        amount
      }
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_BUNDLE_MUTATION = gql`
  mutation CreateBundle($input: CreateBundleInput!) {
    createBundle(input: $input) {
      __typename
      ... on CreateBundleSuccess {
        bundle {
          id
          name
          slug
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
    }
  }
`;

export const UPDATE_BUNDLE_MUTATION = gql`
  mutation UpdateBundle($id: String!, $input: UpdateBundleInput!) {
    updateBundle(id: $id, input: $input) {
      __typename
      ... on UpdateBundleSuccess {
        bundle {
          id
          name
          slug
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
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const DELETE_BUNDLE_MUTATION = gql`
  mutation DeleteBundle($id: String!) {
    deleteBundle(id: $id) {
      __typename
      ... on DeleteBundleSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const PUBLISH_BUNDLE_MUTATION = gql`
  mutation PublishBundle($id: String!) {
    publishBundle(id: $id) {
      __typename
      ... on UpdateBundleSuccess {
        bundle {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
      ... on GqlValidationError {
        message
        code
      }
    }
  }
`;

export const ARCHIVE_BUNDLE_MUTATION = gql`
  mutation ArchiveBundle($id: String!) {
    archiveBundle(id: $id) {
      __typename
      ... on UpdateBundleSuccess {
        bundle {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
      ... on GqlValidationError {
        message
        code
      }
    }
  }
`;
