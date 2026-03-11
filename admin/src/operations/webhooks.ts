import { gql } from 'urql';

export const WEBHOOK_SUBSCRIPTIONS_QUERY = gql`
  query WebhookSubscriptions {
    webhookSubscriptions {
      id
      url
      eventTypes
      isActive
      description
      createdAt
      updatedAt
    }
  }
`;

export const WEBHOOK_SUBSCRIPTION_QUERY = gql`
  query WebhookSubscription($id: String!) {
    webhookSubscription(id: $id) {
      id
      url
      eventTypes
      isActive
      description
      headers
      createdAt
      updatedAt
    }
  }
`;

export const WEBHOOK_DELIVERIES_QUERY = gql`
  query WebhookDeliveries($subscriptionId: String!) {
    webhookDeliveries(subscriptionId: $subscriptionId) {
      id
      webhookSubscriptionId
      eventOutboxId
      status
      httpStatusCode
      requestBody
      responseBody
      attempts
      nextRetryAt
      lastError
      createdAt
    }
  }
`;

export const CREATE_WEBHOOK_SUBSCRIPTION_MUTATION = gql`
  mutation CreateWebhookSubscription($input: CreateWebhookSubscriptionGqlInput!) {
    createWebhookSubscription(input: $input) {
      __typename
      ... on WebhookSubscriptionSuccess {
        subscription {
          id
          url
          eventTypes
          isActive
          description
          createdAt
        }
        secret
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

export const UPDATE_WEBHOOK_SUBSCRIPTION_MUTATION = gql`
  mutation UpdateWebhookSubscription($input: UpdateWebhookSubscriptionGqlInput!) {
    updateWebhookSubscription(input: $input) {
      __typename
      ... on WebhookSubscriptionSuccess {
        subscription {
          id
          url
          eventTypes
          isActive
          description
          updatedAt
        }
        secret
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

export const DELETE_WEBHOOK_SUBSCRIPTION_MUTATION = gql`
  mutation DeleteWebhookSubscription($id: String!) {
    deleteWebhookSubscription(id: $id) {
      __typename
      ... on DeleteWebhookSuccess {
        deleted
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const ROTATE_WEBHOOK_SECRET_MUTATION = gql`
  mutation RotateWebhookSecret($id: String!) {
    rotateWebhookSecret(id: $id) {
      __typename
      ... on RotateSecretSuccess {
        subscription {
          id
          url
        }
        secret
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;
