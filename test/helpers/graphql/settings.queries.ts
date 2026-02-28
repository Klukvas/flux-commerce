export const UPDATE_SETTING = `
  mutation UpdateSetting($input: UpdateSettingInput!) {
    updateSetting(input: $input) {
      id
      key
      value
      group
      isPublic
    }
  }
`;

export const PUBLIC_SETTINGS = `
  query PublicSettings {
    publicSettings {
      id
      key
      value
      group
      isPublic
    }
  }
`;

export const ALL_SETTINGS = `
  query AllSettings($limit: Int) {
    allSettings(limit: $limit) {
      id
      key
      value
      group
      isPublic
    }
  }
`;

export const SETTINGS_BY_GROUP = `
  query SettingsByGroup($group: String!, $limit: Int) {
    settingsByGroup(group: $group, limit: $limit) {
      id
      key
      value
      group
      isPublic
    }
  }
`;

export const DELETE_SETTING = `
  mutation DeleteSetting($key: String!) {
    deleteSetting(key: $key)
  }
`;

export const CREATE_CONTENT_PAGE = `
  mutation CreateContentPage($input: CreateContentPageInput!) {
    createContentPage(input: $input) {
      id
      slug
      title
      body
      status
      seoTitle
      seoDescription
    }
  }
`;

export const CONTENT_PAGES = `
  query ContentPages($status: ContentPageStatus, $page: Int, $limit: Int) {
    contentPages(status: $status, page: $page, limit: $limit) {
      pages {
        id
        slug
        title
        status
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

export const UPDATE_CONTENT_PAGE = `
  mutation UpdateContentPage($id: String!, $input: UpdateContentPageInput!) {
    updateContentPage(id: $id, input: $input) {
      id
      slug
      title
      body
      status
    }
  }
`;

export const PUBLISH_CONTENT_PAGE = `
  mutation PublishContentPage($id: String!) {
    publishContentPage(id: $id) {
      id
      slug
      title
      status
    }
  }
`;

export const CONTENT_PAGE_BY_SLUG = `
  query ContentPage($slug: String!) {
    contentPage(slug: $slug) {
      id
      slug
      title
      body
      status
    }
  }
`;
