export const CREATE_ATTRIBUTE_DEFINITION = `
  mutation CreateAttributeDefinition($input: CreateAttributeDefinitionInput!) {
    createAttributeDefinition(input: $input) {
      ... on CreateAttributeDefinitionSuccess {
        __typename
        definition {
          id
          name
          slug
          type
          isFilterable
          isVisible
          position
          options { id label value position }
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
    }
  }
`;

export const CREATE_ATTRIBUTE_OPTION = `
  mutation CreateAttributeOption($definitionId: String!, $input: CreateAttributeOptionInput!) {
    createAttributeOption(definitionId: $definitionId, input: $input) {
      ... on CreateAttributeOptionSuccess {
        __typename
        option {
          id
          label
          value
          position
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
    }
  }
`;

export const ATTRIBUTE_DEFINITIONS = `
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
        options { id label value position }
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

export const ATTRIBUTE_DEFINITION = `
  query AttributeDefinition($id: String, $slug: String) {
    attributeDefinition(id: $id, slug: $slug) {
      id
      name
      slug
      type
      isFilterable
      isVisible
      position
      options { id label value position }
    }
  }
`;

export const UPDATE_ATTRIBUTE_DEFINITION = `
  mutation UpdateAttributeDefinition($id: String!, $input: UpdateAttributeDefinitionInput!) {
    updateAttributeDefinition(id: $id, input: $input) {
      ... on UpdateAttributeDefinitionSuccess {
        __typename
        definition {
          id
          name
          slug
          type
          isFilterable
          isVisible
          position
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
    }
  }
`;

export const UPDATE_ATTRIBUTE_OPTION = `
  mutation UpdateAttributeOption($id: String!, $input: UpdateAttributeOptionInput!) {
    updateAttributeOption(id: $id, input: $input) {
      ... on UpdateAttributeOptionSuccess {
        __typename
        option {
          id
          label
          position
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
    }
  }
`;

export const DELETE_ATTRIBUTE_OPTION = `
  mutation DeleteAttributeOption($id: String!) {
    deleteAttributeOption(id: $id) {
      ... on DeleteAttributeOptionSuccess {
        __typename
        success
      }
      ... on GqlValidationError {
        __typename
        message
        code
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
    }
  }
`;

export const DELETE_ATTRIBUTE_DEFINITION = `
  mutation DeleteAttributeDefinition($id: String!) {
    deleteAttributeDefinition(id: $id) {
      ... on DeleteAttributeDefinitionSuccess {
        __typename
        success
      }
      ... on GqlValidationError {
        __typename
        message
        code
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
    }
  }
`;
