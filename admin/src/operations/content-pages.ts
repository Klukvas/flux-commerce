import { gql } from 'urql';

export const CONTENT_PAGES_QUERY = gql`
  query ContentPages($status: ContentPageStatus, $page: Int, $limit: Int) {
    contentPages(status: $status, page: $page, limit: $limit) {
      pages {
        id
        slug
        title
        status
        seoTitle
        seoDescription
        publishedAt
        createdAt
        updatedAt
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

export const CONTENT_PAGE_QUERY = gql`
  query ContentPage($slug: String!) {
    contentPage(slug: $slug) {
      id
      slug
      title
      body
      status
      seoTitle
      seoDescription
      publishedAt
      createdAt
      updatedAt
    }
  }
`;

export const CONTENT_PAGE_EDIT_QUERY = gql`
  query ContentPageForEdit($page: Int, $limit: Int) {
    contentPages(page: $page, limit: $limit) {
      pages {
        id
        slug
        title
        body
        status
        seoTitle
        seoDescription
        publishedAt
        createdAt
        updatedAt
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

export const CREATE_CONTENT_PAGE_MUTATION = gql`
  mutation CreateContentPage($input: CreateContentPageInput!) {
    createContentPage(input: $input) {
      id
      slug
      title
      status
      createdAt
    }
  }
`;

export const UPDATE_CONTENT_PAGE_MUTATION = gql`
  mutation UpdateContentPage($id: String!, $input: UpdateContentPageInput!) {
    updateContentPage(id: $id, input: $input) {
      id
      slug
      title
      body
      status
      seoTitle
      seoDescription
      publishedAt
      updatedAt
    }
  }
`;

export const DELETE_CONTENT_PAGE_MUTATION = gql`
  mutation DeleteContentPage($id: String!) {
    deleteContentPage(id: $id)
  }
`;

export const PUBLISH_CONTENT_PAGE_MUTATION = gql`
  mutation PublishContentPage($id: String!) {
    publishContentPage(id: $id) {
      id
      status
      publishedAt
    }
  }
`;
