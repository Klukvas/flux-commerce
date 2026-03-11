import { gql } from 'urql';

export const PRODUCT_CARD_FRAGMENT = `
  id
  name
  slug
  status
  metaTitle
  metaDescription
  variants {
    id
    sku
    prices {
      id
      variantId
      amount
      compareAtAmount
      currencyCode
      priceListId
    }
    attributeValues {
      id
      attributeDefinitionId
      value
    }
  }
  media {
    id
    url
    altText
    position
  }
  categories {
    id
    name
    slug
  }
  priceRange {
    min { amount currency }
    max { amount currency }
  }
`;

export const PRODUCTS_QUERY = gql`
  query Products(
    $first: Int
    $after: String
    $filter: ProductFilterInput
    $sort: ProductSortInput
  ) {
    products(
      first: $first
      after: $after
      filter: $filter
      sort: $sort
    ) {
      totalCount
      edges {
        cursor
        node {
          ${PRODUCT_CARD_FRAGMENT}
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
    }
  }
`;

export const PRODUCT_DETAIL_QUERY = gql`
  query ProductDetail($slug: String) {
    product(slug: $slug) {
      id
      name
      slug
      description
      shortDescription
      metaTitle
      metaDescription
      ogImageUrl
      metadata
      status
      createdAt
      updatedAt
      variants {
        id
        name
        sku
        position
        weight
        dimensions {
          length
          width
          height
          unit
        }
        createdAt
        updatedAt
        prices {
          id
          variantId
          amount
          compareAtAmount
          currencyCode
          priceListId
        }
        attributeValues {
          id
          attributeDefinitionId
          value
        }
        media {
          id
          url
          mimeType
          type
          altText
          position
          width
          height
          fileSize
          createdAt
        }
      }
      media {
        id
        url
        mimeType
        type
        altText
        position
        width
        height
        fileSize
        createdAt
      }
      categories {
        id
        name
        slug
        description
        parentId
        position
        metaTitle
        metaDescription
        createdAt
        updatedAt
      }
      collections {
        id
        name
        slug
        description
        createdAt
        updatedAt
      }
      attributeValues {
        id
        attributeDefinitionId
        value
      }
      priceRange {
        min {
          amount
          currency
        }
        max {
          amount
          currency
        }
      }
    }
  }
`;

export const ATTRIBUTE_DEFINITIONS_QUERY = gql`
  query AttributeDefinitions {
    attributeDefinitions(limit: 100) {
      definitions {
        id
        name
        type
        options {
          id
          value
          label
        }
      }
    }
  }
`;

/** Fragment for variant-centric catalog cards */
export const CATALOG_VARIANT_FRAGMENT = `
  id
  sku
  name
  prices {
    id
    amount
    compareAtAmount
    currencyCode
  }
  media {
    id
    url
    altText
    position
  }
  attributeValues {
    id
    attributeDefinitionId
    value
  }
  product {
    id
    name
    slug
    categories {
      id
      name
      slug
    }
    media {
      id
      url
      altText
      position
    }
  }
`;

export const CATALOG_VARIANTS_QUERY = gql`
  query CatalogVariants(
    $first: Int
    $after: String
    $filter: CatalogVariantFilterInput
    $sort: CatalogVariantSortInput
  ) {
    catalogVariants(
      first: $first
      after: $after
      filter: $filter
      sort: $sort
    ) {
      totalCount
      edges {
        cursor
        node {
          ${CATALOG_VARIANT_FRAGMENT}
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
    }
  }
`;

export const RELATED_VARIANTS_QUERY = gql`
  query RelatedVariants($categorySlug: String!, $first: Int) {
    catalogVariants(filter: { categorySlug: $categorySlug }, first: $first) {
      edges {
        node {
          ${CATALOG_VARIANT_FRAGMENT}
        }
      }
    }
  }
`;

export const HOME_NEW_ARRIVALS_VARIANTS_QUERY = gql`
  query NewArrivalVariants($first: Int) {
    catalogVariants(
      first: $first
      sort: { field: CREATED_AT, direction: DESC }
    ) {
      edges {
        node {
          ${CATALOG_VARIANT_FRAGMENT}
        }
      }
    }
  }
`;

export const HOME_TRENDING_VARIANTS_QUERY = gql`
  query TrendingVariants($first: Int) {
    catalogVariants(first: $first) {
      edges {
        node {
          ${CATALOG_VARIANT_FRAGMENT}
        }
      }
    }
  }
`;
