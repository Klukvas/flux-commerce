// Deeply nested query via aliasing to test depth limits
export const DEPTH_ATTACK_QUERY = `
  query DepthAttack {
    a: products(first: 1) {
      edges {
        node {
          id
        }
      }
      pageInfo {
        hasNextPage
      }
      totalCount
    }
    b: products(first: 1) {
      edges {
        node {
          id
        }
      }
      pageInfo {
        hasNextPage
      }
      totalCount
    }
    c: products(first: 1) {
      edges {
        node {
          id
        }
      }
      pageInfo {
        hasNextPage
      }
      totalCount
    }
    d: products(first: 1) {
      edges {
        node {
          id
        }
      }
      pageInfo {
        hasNextPage
      }
      totalCount
    }
    e: products(first: 1) {
      edges {
        node {
          id
        }
      }
      pageInfo {
        hasNextPage
      }
      totalCount
    }
  }
`;

// SQL injection payloads
export const SQL_INJECTION_SEARCH = `
  query SQLInjection($search: String) {
    products(first: 10, filter: { search: $search }) {
      edges {
        node {
          id
          name
        }
      }
      totalCount
    }
  }
`;

// XSS payload test
export const CREATE_CATEGORY_XSS = `
  mutation CreateCategoryXSS($input: CreateCategoryInput!) {
    createCategory(input: $input) {
      ... on CreateCategorySuccess {
        __typename
        category {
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

// Protected query for testing auth
export const ME_QUERY = `
  query Me {
    me {
      id
      email
      firstName
      lastName
    }
  }
`;

// Admin-only query
export const ADMIN_ORDERS_QUERY = `
  query AdminOrders($input: ListOrdersInput!) {
    adminOrders(input: $input) {
      edges {
        node {
          id
          status
        }
      }
      totalCount
    }
  }
`;

// Order query for IDOR tests
export const ORDER_QUERY = `
  query Order($id: String!) {
    order(id: $id) {
      id
      status
      grandTotal
      currencyCode
    }
  }
`;

// Cancel order mutation for IDOR tests (admin-only)
export const CANCEL_ORDER_MUTATION = `
  mutation CancelOrder($input: CancelOrderInput!) {
    cancelOrder(input: $input) {
      ... on CancelOrderSuccess {
        __typename
        order { id status }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
      ... on GqlOrderStateError {
        __typename
        message
        code
      }
    }
  }
`;

// Cart query for IDOR tests
export const CART_QUERY = `
  query Cart($id: String) {
    cart(id: $id) {
      id
      items { id variantId quantity }
      subtotal
      total
    }
  }
`;

// Add to cart with invalid quantity
export const ADD_TO_CART_MUTATION = `
  mutation AddToCart($input: AddToCartInput!) {
    addToCart(input: $input) {
      ... on AddToCartSuccess {
        __typename
        cart { id itemCount }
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
      }
      ... on GqlInsufficientStockError {
        __typename
        message
      }
    }
  }
`;

// Products query for field injection
export const PRODUCTS_QUERY = `
  query Products($first: Int, $filter: ProductFilterInput) {
    products(first: $first, filter: $filter) {
      edges {
        node {
          id
          name
          slug
        }
      }
      totalCount
    }
  }
`;

// Approve return - admin only
export const APPROVE_RETURN_MUTATION = `
  mutation ApproveReturn($input: ApproveReturnInput!) {
    approveReturn(input: $input) {
      ... on ApproveReturnSuccess {
        __typename
        returnRequest { id }
      }
      ... on GqlNotFoundError {
        __typename
        message
      }
    }
  }
`;

// Customer orders query
export const MY_ORDERS_QUERY = `
  query MyOrders($first: Int) {
    orders(first: $first) {
      edges {
        node {
          id
          status
          grandTotal
        }
      }
      totalCount
    }
  }
`;

// Customer returns query
export const MY_RETURNS_QUERY = `
  query MyReturns($first: Int) {
    returnRequests(first: $first) {
      edges {
        node {
          id
        }
      }
      totalCount
    }
  }
`;

// Introspection query
export const INTROSPECTION_QUERY = `
  query IntrospectionQuery {
    __schema {
      types {
        name
      }
    }
  }
`;
