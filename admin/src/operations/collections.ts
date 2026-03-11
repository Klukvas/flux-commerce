import { gql } from 'urql';

export const COLLECTIONS_QUERY = gql`
  query Collections($first: Int, $after: String, $search: String) {
    collections(first: $first, after: $after, search: $search) {
      edges {
        node {
          id
          name
          slug
          description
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

export const CREATE_COLLECTION_MUTATION = gql`
  mutation CreateCollection($input: CreateCollectionInput!) {
    createCollection(input: $input) {
      __typename
      ... on CreateCollectionSuccess {
        collection {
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

export const UPDATE_COLLECTION_MUTATION = gql`
  mutation UpdateCollection($id: String!, $input: UpdateCollectionInput!) {
    updateCollection(id: $id, input: $input) {
      __typename
      ... on UpdateCollectionSuccess {
        collection {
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

export const COLLECTION_BY_ID_QUERY = gql`
  query CollectionById($id: String!) {
    collectionById(id: $id) {
      id
      name
      slug
      description
      createdAt
      updatedAt
      products {
        id
        name
        slug
        status
        media {
          id
          url
          altText
          mimeType
          position
        }
        variants {
          id
          sku
          prices {
            amount
            currencyCode
          }
        }
        priceRange {
          min {
            amount
            currency
          }
          max {
            amount
            currency
          }
        }
      }
    }
  }
`;

export const ADD_PRODUCT_TO_COLLECTION = gql`
  mutation AddProductToCollection($collectionId: String!, $productId: String!) {
    addProductToCollection(collectionId: $collectionId, productId: $productId) {
      __typename
      ... on AddProductToCollectionSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const REMOVE_PRODUCT_FROM_COLLECTION = gql`
  mutation RemoveProductFromCollection($collectionId: String!, $productId: String!) {
    removeProductFromCollection(collectionId: $collectionId, productId: $productId) {
      __typename
      ... on RemoveProductFromCollectionSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const DELETE_COLLECTION_MUTATION = gql`
  mutation DeleteCollection($id: String!) {
    deleteCollection(id: $id) {
      __typename
      ... on DeleteCollectionSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;
