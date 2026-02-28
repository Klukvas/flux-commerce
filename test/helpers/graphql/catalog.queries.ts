export const CREATE_CATEGORY = `
  mutation CreateCategory($input: CreateCategoryInput!) {
    createCategory(input: $input) {
      ... on CreateCategorySuccess {
        __typename
        category {
          id
          name
          slug
          description
          parentId
          position
        }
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

export const CATEGORIES = `
  query Categories($parentId: String) {
    categories(parentId: $parentId) {
      id
      name
      slug
      description
    }
  }
`;

export const CREATE_PRODUCT = `
  mutation CreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
      ... on CreateProductSuccess {
        __typename
        product {
          id
          name
          slug
          description
          status
        }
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

export const UPDATE_PRODUCT = `
  mutation UpdateProduct($id: String!, $input: UpdateProductInput!) {
    updateProduct(id: $id, input: $input) {
      ... on UpdateProductSuccess {
        __typename
        product {
          id
          name
          slug
          description
          status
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

export const PUBLISH_PRODUCT = `
  mutation PublishProduct($id: String!) {
    publishProduct(id: $id) {
      ... on PublishProductSuccess {
        __typename
        product {
          id
          status
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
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

export const ARCHIVE_PRODUCT = `
  mutation ArchiveProduct($id: String!) {
    archiveProduct(id: $id) {
      ... on ArchiveProductSuccess {
        __typename
        product {
          id
          status
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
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

export const CREATE_VARIANT = `
  mutation CreateProductVariant($productId: String!, $input: CreateVariantInput!) {
    createProductVariant(productId: $productId, input: $input) {
      ... on CreateVariantSuccess {
        __typename
        variant {
          id
          sku
          name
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

export const PRODUCTS = `
  query Products($first: Int, $after: String, $filter: ProductFilterInput) {
    products(first: $first, after: $after, filter: $filter) {
      edges {
        node {
          id
          name
          slug
          status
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

export const PRODUCT_BY_SLUG = `
  query Product($slug: String) {
    product(slug: $slug) {
      id
      name
      slug
      status
      description
    }
  }
`;

export const CREATE_COLLECTION = `
  mutation CreateCollection($input: CreateCollectionInput!) {
    createCollection(input: $input) {
      ... on CreateCollectionSuccess {
        __typename
        collection {
          id
          name
          slug
          description
        }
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

export const UPDATE_COLLECTION = `
  mutation UpdateCollection($id: String!, $input: UpdateCollectionInput!) {
    updateCollection(id: $id, input: $input) {
      ... on UpdateCollectionSuccess {
        __typename
        collection {
          id
          name
          slug
          description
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

export const DELETE_COLLECTION = `
  mutation DeleteCollection($id: String!) {
    deleteCollection(id: $id) {
      ... on DeleteCollectionSuccess {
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

export const CATEGORY_BY_SLUG = `
  query Category($slug: String!) {
    category(slug: $slug) {
      id
      name
      slug
      description
    }
  }
`;

export const UPDATE_CATEGORY = `
  mutation UpdateCategory($id: String!, $input: UpdateCategoryInput!) {
    updateCategory(id: $id, input: $input) {
      ... on UpdateCategorySuccess {
        __typename
        category {
          id
          name
          slug
          description
          position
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

export const DELETE_CATEGORY = `
  mutation DeleteCategory($id: String!) {
    deleteCategory(id: $id) {
      ... on DeleteCategorySuccess {
        __typename
        success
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

export const DELETE_PRODUCT = `
  mutation DeleteProduct($id: String!) {
    deleteProduct(id: $id) {
      ... on DeleteProductSuccess {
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

export const UPDATE_VARIANT = `
  mutation UpdateProductVariant($id: String!, $input: UpdateVariantInput!) {
    updateProductVariant(id: $id, input: $input) {
      ... on UpdateVariantSuccess {
        __typename
        variant {
          id
          sku
          name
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

export const DELETE_VARIANT = `
  mutation DeleteProductVariant($id: String!) {
    deleteProductVariant(id: $id) {
      ... on DeleteVariantSuccess {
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

export const COLLECTIONS = `
  query Collections($first: Int, $after: String) {
    collections(first: $first, after: $after) {
      edges {
        node {
          id
          name
          slug
          description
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

export const COLLECTION_BY_SLUG = `
  query Collection($slug: String!) {
    collection(slug: $slug) {
      id
      name
      slug
      description
    }
  }
`;

export const PRODUCT_BY_ID = `
  query ProductById($id: String) {
    product(id: $id) {
      id
      name
      slug
      status
      description
    }
  }
`;
