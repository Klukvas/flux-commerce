export const CREATE_WEBHOOK_SUBSCRIPTION = `
  mutation CreateWebhookSubscription($input: CreateWebhookSubscriptionGqlInput!) {
    createWebhookSubscription(input: $input) {
      ... on WebhookSubscriptionSuccess {
        __typename
        subscription {
          id
          url
          eventTypes
          description
          isActive
        }
        secret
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

export const WEBHOOK_SUBSCRIPTIONS = `
  query WebhookSubscriptions {
    webhookSubscriptions {
      id
      url
      eventTypes
      description
      isActive
    }
  }
`;

export const WEBHOOK_SUBSCRIPTION = `
  query WebhookSubscription($id: String!) {
    webhookSubscription(id: $id) {
      id
      url
      eventTypes
      description
      isActive
    }
  }
`;

export const UPDATE_WEBHOOK_SUBSCRIPTION = `
  mutation UpdateWebhookSubscription($input: UpdateWebhookSubscriptionGqlInput!) {
    updateWebhookSubscription(input: $input) {
      ... on WebhookSubscriptionSuccess {
        __typename
        subscription {
          id
          url
          eventTypes
          description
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

export const ROTATE_WEBHOOK_SECRET = `
  mutation RotateWebhookSecret($id: String!) {
    rotateWebhookSecret(id: $id) {
      ... on RotateSecretSuccess {
        __typename
        subscription {
          id
        }
        secret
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

export const DELETE_WEBHOOK_SUBSCRIPTION = `
  mutation DeleteWebhookSubscription($id: String!) {
    deleteWebhookSubscription(id: $id) {
      ... on DeleteWebhookSuccess {
        __typename
        success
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

export const EVENT_LOGS = `
  query EventLogs($first: Int, $after: String, $eventType: String) {
    eventLogs(input: { first: $first, after: $after, eventType: $eventType }) {
      edges {
        node {
          id
          eventType
          aggregateType
          aggregateId
          createdAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`;

export const WEBHOOK_DELIVERIES = `
  query WebhookDeliveries($subscriptionId: String!) {
    webhookDeliveries(subscriptionId: $subscriptionId) {
      id
      subscriptionId
      eventType
      status
      attempts
    }
  }
`;
