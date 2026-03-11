import { gql } from 'urql';

export const PRODUCTS_QUERY = gql`
  query Products(
    $first: Int
    $after: String
    $filter: ProductFilterInput
    $sort: ProductSortInput
  ) {
    products(first: $first, after: $after, filter: $filter, sort: $sort) {
      edges {
        node {
          id
          name
          slug
          status
          createdAt
          updatedAt
          variants {
            id
            sku
            prices {
              amount
              currencyCode
            }
          }
          media {
            id
            url
            altText
            mimeType
            position
          }
          categories {
            id
            name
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
        cursor
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      totalCount
    }
  }
`;

export const PRODUCT_QUERY = gql`
  query Product($id: String!) {
    product(id: $id) {
      id
      name
      slug
      description
      shortDescription
      status
      metadata
      metaTitle
      metaDescription
      ogImageUrl
      createdAt
      updatedAt
      variants {
        id
        sku
        name
        prices {
          id
          amount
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
          altText
          mimeType
        }
      }
      categories {
        id
        name
      }
      collections {
        id
        name
      }
      media {
        id
        url
        altText
        mimeType
        fileSize
        position
      }
      attributeValues {
        id
        attributeDefinitionId
        value
        isRequired
      }
    }
  }
`;

export const SELECT_ATTRIBUTE_DEFINITIONS_QUERY = gql`
  query SelectAttributeDefinitions {
    attributeDefinitions(limit: 100) {
      definitions {
        id
        name
        slug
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

export const CATEGORIES_SELECT_QUERY = gql`
  query CategoriesSelect {
    categories {
      id
      name
      slug
      children {
        id
        name
        slug
      }
    }
  }
`;

export const CREATE_PRODUCT_MUTATION = gql`
  mutation CreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
      __typename
      ... on CreateProductSuccess {
        product {
          id
          name
          slug
          status
        }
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

export const UPDATE_PRODUCT_MUTATION = gql`
  mutation UpdateProduct($id: String!, $input: UpdateProductInput!) {
    updateProduct(id: $id, input: $input) {
      __typename
      ... on UpdateProductSuccess {
        product {
          id
          name
          slug
          status
        }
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

export const PUBLISH_PRODUCT_MUTATION = gql`
  mutation PublishProduct($id: String!) {
    publishProduct(id: $id) {
      __typename
      ... on PublishProductSuccess {
        product {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
      ... on GqlValidationError {
        message
        code
      }
    }
  }
`;

export const ARCHIVE_PRODUCT_MUTATION = gql`
  mutation ArchiveProduct($id: String!) {
    archiveProduct(id: $id) {
      __typename
      ... on ArchiveProductSuccess {
        product {
          id
          status
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
      ... on GqlValidationError {
        message
        code
      }
    }
  }
`;

export const DELETE_PRODUCT_MUTATION = gql`
  mutation DeleteProduct($id: String!) {
    deleteProduct(id: $id) {
      __typename
      ... on DeleteProductSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const REQUEST_MEDIA_UPLOAD_MUTATION = gql`
  mutation RequestMediaUpload($input: RequestMediaUploadInput!) {
    requestMediaUpload(input: $input) {
      __typename
      ... on RequestMediaUploadSuccess {
        mediaAsset {
          id
          url
          altText
          mimeType
          fileSize
          position
        }
        uploadUrl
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

export const CONFIRM_MEDIA_UPLOAD_MUTATION = gql`
  mutation ConfirmMediaUpload($id: String!) {
    confirmMediaUpload(id: $id) {
      __typename
      ... on ConfirmMediaUploadSuccess {
        mediaAsset {
          id
          url
          altText
          mimeType
          fileSize
          position
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const CREATE_VARIANT_MUTATION = gql`
  mutation CreateProductVariant($productId: String!, $input: CreateVariantInput!) {
    createProductVariant(productId: $productId, input: $input) {
      __typename
      ... on CreateVariantSuccess {
        variant {
          id
          name
          sku
        }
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

export const UPDATE_VARIANT_MUTATION = gql`
  mutation UpdateProductVariant($id: String!, $input: UpdateVariantInput!) {
    updateProductVariant(id: $id, input: $input) {
      __typename
      ... on UpdateVariantSuccess {
        variant {
          id
          name
          sku
        }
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

export const DELETE_VARIANT_MUTATION = gql`
  mutation DeleteProductVariant($id: String!) {
    deleteProductVariant(id: $id) {
      __typename
      ... on DeleteVariantSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const REORDER_MEDIA_MUTATION = gql`
  mutation ReorderMedia($ids: [String!]!, $productId: String, $variantId: String) {
    reorderMedia(ids: $ids, productId: $productId, variantId: $variantId) {
      id
      url
      altText
      mimeType
      position
    }
  }
`;

export const UPDATE_MEDIA_MUTATION = gql`
  mutation UpdateMediaAsset($id: String!, $altText: String!) {
    updateMediaAsset(id: $id, altText: $altText) {
      __typename
      ... on UpdateMediaSuccess {
        mediaAsset {
          id
          altText
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const DELETE_MEDIA_MUTATION = gql`
  mutation DeleteMedia($id: String!) {
    deleteMedia(id: $id) {
      __typename
      ... on DeleteMediaSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;
