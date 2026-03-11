import { gql } from 'urql';

export const CATEGORIES_QUERY = gql`
  query Categories($parentId: String) {
    categories(parentId: $parentId) {
      id
      name
      slug
      description
      position
      parentId
      productCount
      children {
        id
        name
        slug
        position
        productCount
      }
      createdAt
    }
  }
`;

export const CATEGORY_QUERY = gql`
  query CategoryById($id: String!) {
    categoryById(id: $id) {
      id
      name
      slug
      description
      position
      parentId
      metaTitle
      metaDescription
      productCount
      children {
        id
        name
        slug
        position
        productCount
      }
      parent {
        id
        name
      }
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_CATEGORY_MUTATION = gql`
  mutation CreateCategory($input: CreateCategoryInput!) {
    createCategory(input: $input) {
      __typename
      ... on CreateCategorySuccess {
        category {
          id
          name
          slug
          parentId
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

export const UPDATE_CATEGORY_MUTATION = gql`
  mutation UpdateCategory($id: String!, $input: UpdateCategoryInput!) {
    updateCategory(id: $id, input: $input) {
      __typename
      ... on UpdateCategorySuccess {
        category {
          id
          name
          slug
          parentId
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

export const DELETE_CATEGORY_MUTATION = gql`
  mutation DeleteCategory($id: String!) {
    deleteCategory(id: $id) {
      __typename
      ... on DeleteCategorySuccess {
        success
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
