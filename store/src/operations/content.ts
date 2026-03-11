import { gql } from 'urql';

export const CONTENT_PAGE_QUERY = gql`
  query ContentPage($slug: String!) {
    contentPage(slug: $slug) {
      id
      slug
      title
      body
      seoTitle
      seoDescription
      status
      publishedAt
      createdAt
      updatedAt
    }
  }
`;

export const CONTENT_PAGES_QUERY = gql`
  query ContentPages($limit: Int, $page: Int, $status: ContentPageStatus) {
    contentPages(limit: $limit, page: $page, status: $status) {
      pages {
        id
        slug
        title
        status
        publishedAt
        createdAt
        updatedAt
      }
      pageInfo {
        page
        limit
        total
        hasNextPage
        hasPreviousPage
      }
    }
  }
`;
