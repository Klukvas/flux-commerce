import { gql } from 'urql';

const CART_FIELDS = `
  id
  customerId
  currencyCode
  status
  subtotal
  discountTotal
  total
  itemCount
  metadata
  expiresAt
  createdAt
  updatedAt
  items {
    id
    cartId
    variantId
    quantity
    unitPrice
    lineTotal
    metadata
    createdAt
    updatedAt
  }
`;

export const CART_QUERY = gql`
  query Cart($id: String, $token: String) {
    cart(id: $id, token: $token) {
      ${CART_FIELDS}
    }
  }
`;

export const CREATE_CART_MUTATION = gql`
  mutation CreateCart($input: CreateCartInput!) {
    createCart(input: $input) {
      __typename
      ... on CreateCartSuccess {
        cart {
          ${CART_FIELDS}
        }
        token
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

export const ADD_TO_CART_MUTATION = gql`
  mutation AddToCart($input: AddToCartInput!) {
    addToCart(input: $input) {
      __typename
      ... on AddToCartSuccess {
        cart {
          ${CART_FIELDS}
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlInsufficientStockError {
        message
        code
        available
        requested
        variantId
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

export const UPDATE_CART_ITEM_MUTATION = gql`
  mutation UpdateCartItem($input: UpdateCartItemInput!) {
    updateCartItem(input: $input) {
      __typename
      ... on UpdateCartItemSuccess {
        cart {
          ${CART_FIELDS}
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
      ... on GqlInsufficientStockError {
        message
        code
        available
        requested
        variantId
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

export const REMOVE_CART_ITEM_MUTATION = gql`
  mutation RemoveCartItem($cartId: String!, $variantId: String!) {
    removeCartItem(cartId: $cartId, variantId: $variantId) {
      __typename
      ... on RemoveCartItemSuccess {
        cart {
          ${CART_FIELDS}
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
    }
  }
`;

export const CLEAR_CART_MUTATION = gql`
  mutation ClearCart($cartId: String!) {
    clearCart(cartId: $cartId) {
      __typename
      ... on ClearCartSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
    }
  }
`;

export const APPLY_COUPON_MUTATION = gql`
  mutation ApplyCoupon($cartId: String!, $code: String!) {
    applyCoupon(cartId: $cartId, code: $code) {
      __typename
      ... on ApplyCouponSuccess {
        cart {
          ${CART_FIELDS}
        }
      }
      ... on GqlCouponError {
        message
        code
        reason
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
    }
  }
`;

export const REMOVE_COUPON_MUTATION = gql`
  mutation RemoveCoupon($cartId: String!, $code: String!) {
    removeCoupon(cartId: $cartId, code: $code) {
      __typename
      ... on RemoveCouponSuccess {
        cart {
          ${CART_FIELDS}
        }
      }
      ... on GqlNotFoundError {
        message
        code
        entity
        entityId
      }
    }
  }
`;
