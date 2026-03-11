export const CREATE_SALES_CHANNEL = `
  mutation CreateSalesChannel($input: CreateSalesChannelInput!) {
    createSalesChannel(input: $input) {
      ... on CreateSalesChannelSuccess {
        __typename
        salesChannel {
          id
          name
          slug
          defaultCurrencyCode
          defaultLocale
          isActive
          apiKeys { id keyPrefix isActive }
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

export const SALES_CHANNELS = `
  query SalesChannels {
    salesChannels {
      id
      name
      slug
      defaultCurrencyCode
      isActive
      apiKeys { id keyPrefix isActive }
    }
  }
`;

export const SALES_CHANNEL = `
  query SalesChannel($id: String!) {
    salesChannel(id: $id) {
      id
      name
      slug
      defaultCurrencyCode
      isActive
      apiKeys { id keyPrefix isActive }
    }
  }
`;

export const UPDATE_SALES_CHANNEL = `
  mutation UpdateSalesChannel($input: UpdateSalesChannelInput!) {
    updateSalesChannel(input: $input) {
      ... on UpdateSalesChannelSuccess {
        __typename
        salesChannel {
          id
          name
          slug
          isActive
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

export const CREATE_SALES_CHANNEL_API_KEY = `
  mutation CreateSalesChannelApiKey($channelId: String!, $label: String) {
    createSalesChannelApiKey(channelId: $channelId, label: $label) {
      ... on CreateApiKeySuccess {
        __typename
        result {
          rawKey
          apiKey {
            id
            keyPrefix
            isActive
            salesChannelId
          }
        }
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

export const REVOKE_SALES_CHANNEL_API_KEY = `
  mutation RevokeSalesChannelApiKey($keyId: String!) {
    revokeSalesChannelApiKey(keyId: $keyId) {
      ... on RevokeApiKeySuccess {
        __typename
        apiKey {
          id
          isActive
        }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
      ... on GqlSalesChannelError {
        __typename
        message
        code
      }
    }
  }
`;

export const ASSIGN_PRODUCTS_TO_CHANNEL = `
  mutation AssignProductsToChannel($input: AssignProductsToChannelInput!) {
    assignProductsToChannel(input: $input) {
      ... on AssignChannelSuccess {
        __typename
        assignedCount
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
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

export const ASSIGN_CATEGORIES_TO_CHANNEL = `
  mutation AssignCategoriesToChannel($input: AssignCategoriesToChannelInput!) {
    assignCategoriesToChannel(input: $input) {
      ... on AssignChannelSuccess {
        __typename
        assignedCount
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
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

export const ASSIGN_COLLECTIONS_TO_CHANNEL = `
  mutation AssignCollectionsToChannel($input: AssignCollectionsToChannelInput!) {
    assignCollectionsToChannel(input: $input) {
      ... on AssignChannelSuccess {
        __typename
        assignedCount
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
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
