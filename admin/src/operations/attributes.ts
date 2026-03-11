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
      }
      pageInfo {
        total
        page
        limit
        hasNextPage
        hasPreviousPage
      }
    }
  }
`;

export const ATTRIBUTE_DEFINITION_QUERY = gql`
  query AttributeDefinition($id: String!) {
    attributeDefinition(id: $id) {
      id
      name
      slug
      type
      isFilterable
      isVisible
      position
      options {
        id
        value
        label
        position
      }
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_ATTRIBUTE_DEFINITION_MUTATION = gql`
  mutation CreateAttributeDefinition($input: CreateAttributeDefinitionInput!) {
    createAttributeDefinition(input: $input) {
      __typename
      ... on CreateAttributeDefinitionSuccess {
        definition {
          id
          name
          slug
          type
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

export const UPDATE_ATTRIBUTE_DEFINITION_MUTATION = gql`
  mutation UpdateAttributeDefinition($id: String!, $input: UpdateAttributeDefinitionInput!) {
    updateAttributeDefinition(id: $id, input: $input) {
      __typename
      ... on UpdateAttributeDefinitionSuccess {
        definition {
          id
          name
          slug
          type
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

export const DELETE_ATTRIBUTE_DEFINITION_MUTATION = gql`
  mutation DeleteAttributeDefinition($id: String!) {
    deleteAttributeDefinition(id: $id) {
      __typename
      ... on DeleteAttributeDefinitionSuccess {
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

export const CREATE_ATTRIBUTE_OPTION_MUTATION = gql`
  mutation CreateAttributeOption($definitionId: String!, $input: CreateAttributeOptionInput!) {
    createAttributeOption(definitionId: $definitionId, input: $input) {
      __typename
      ... on CreateAttributeOptionSuccess {
        option {
          id
          value
          label
          position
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

export const UPDATE_ATTRIBUTE_OPTION_MUTATION = gql`
  mutation UpdateAttributeOption($id: String!, $input: UpdateAttributeOptionInput!) {
    updateAttributeOption(id: $id, input: $input) {
      __typename
      ... on UpdateAttributeOptionSuccess {
        option {
          id
          value
          label
          position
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

export const DELETE_ATTRIBUTE_OPTION_MUTATION = gql`
  mutation DeleteAttributeOption($id: String!) {
    deleteAttributeOption(id: $id) {
      __typename
      ... on DeleteAttributeOptionSuccess {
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
