import { gql } from 'urql';

export const NOTIFICATION_MESSAGES_QUERY = gql`
  query NotificationMessages($first: Int, $channel: String, $status: String) {
    notificationMessages(first: $first, channel: $channel, status: $status) {
      id
      templateId
      channel
      recipient
      subject
      body
      status
      context
      sentAt
      createdAt
      logs {
        id
        event
        errorMessage
        createdAt
      }
    }
  }
`;

export const NOTIFICATION_MESSAGE_QUERY = gql`
  query NotificationMessage($id: String!) {
    notificationMessage(id: $id) {
      id
      templateId
      channel
      recipient
      subject
      body
      status
      context
      sentAt
      createdAt
      logs {
        id
        event
        providerResponse
        errorMessage
        createdAt
      }
    }
  }
`;

export const NOTIFICATION_TEMPLATES_QUERY = gql`
  query NotificationTemplates {
    notificationTemplates {
      id
      slug
      channel
      subjectTemplate
      bodyTemplate
      locale
      isActive
      createdAt
      updatedAt
    }
  }
`;
