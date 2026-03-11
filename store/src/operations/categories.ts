import { gql } from 'urql';

export const CATEGORIES_QUERY = gql`
  query Categories {
    categories {
      id
      name
      slug
      description
      parentId
      children {
        id
        name
        slug
        description
      }
    }
  }
`;

export const CATEGORY_QUERY = gql`
  query Category($slug: String!) {
    category(slug: $slug) {
      id
      name
      slug
      description
      metaTitle
      metaDescription
      parentId
      parent {
        id
        name
        slug
      }
      children {
        id
        name
        slug
      }
    }
  }
`;
