import { gql } from 'urql';

export const ALL_SETTINGS_QUERY = gql`
  query AllSettings($limit: Int) {
    allSettings(limit: $limit) {
      id
      key
      value
      group
      isPublic
      createdAt
      updatedAt
    }
  }
`;

export const SETTINGS_BY_GROUP_QUERY = gql`
  query SettingsByGroup($group: String!, $limit: Int) {
    settingsByGroup(group: $group, limit: $limit) {
      id
      key
      value
      group
      isPublic
      createdAt
      updatedAt
    }
  }
`;

export const UPDATE_SETTING_MUTATION = gql`
  mutation UpdateSetting($input: UpdateSettingInput!) {
    updateSetting(input: $input) {
      id
      key
      value
      group
      isPublic
      updatedAt
    }
  }
`;

export const DELETE_SETTING_MUTATION = gql`
  mutation DeleteSetting($key: String!) {
    deleteSetting(key: $key)
  }
`;
