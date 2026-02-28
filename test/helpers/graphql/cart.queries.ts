export const CREATE_CART = `
  mutation CreateCart($input: CreateCartInput!) {
    createCart(input: $input) {
      ... on CreateCartSuccess {
        __typename
        cart {
          id
          currencyCode
          status
          items { id variantId quantity }
          subtotal
          discountTotal
          total
          itemCount
        }
        token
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

export const CART = `
  query Cart($id: String) {
    cart(id: $id) {
      id
      currencyCode
      status
      items {
        id
        variantId
        quantity
        unitPrice
        lineTotal
      }
      subtotal
      discountTotal
      total
      itemCount
    }
  }
`;

export const ADD_TO_CART = `
  mutation AddToCart($input: AddToCartInput!) {
    addToCart(input: $input) {
      ... on AddToCartSuccess {
        __typename
        cart {
          id
          items { id variantId quantity }
          subtotal
          total
          itemCount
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
      ... on GqlInsufficientStockError {
        __typename
        message
        variantId
        requested
        available
      }
    }
  }
`;

export const UPDATE_CART_ITEM = `
  mutation UpdateCartItem($input: UpdateCartItemInput!) {
    updateCartItem(input: $input) {
      ... on UpdateCartItemSuccess {
        __typename
        cart {
          id
          items { id variantId quantity }
          subtotal
          total
          itemCount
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
      ... on GqlInsufficientStockError {
        __typename
        message
        variantId
        requested
        available
      }
    }
  }
`;

export const REMOVE_CART_ITEM = `
  mutation RemoveCartItem($cartId: String!, $variantId: String!) {
    removeCartItem(cartId: $cartId, variantId: $variantId) {
      ... on RemoveCartItemSuccess {
        __typename
        cart {
          id
          items { id variantId quantity }
          subtotal
          total
          itemCount
        }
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

export const APPLY_COUPON = `
  mutation ApplyCoupon($cartId: String!, $code: String!) {
    applyCoupon(cartId: $cartId, code: $code) {
      ... on ApplyCouponSuccess {
        __typename
        cart {
          id
          subtotal
          discountTotal
          total
          itemCount
        }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
      ... on GqlCouponError {
        __typename
        message
        reason
      }
    }
  }
`;

export const REMOVE_COUPON = `
  mutation RemoveCoupon($cartId: String!, $code: String!) {
    removeCoupon(cartId: $cartId, code: $code) {
      ... on RemoveCouponSuccess {
        __typename
        cart {
          id
          subtotal
          discountTotal
          total
          itemCount
        }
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

export const CLEAR_CART = `
  mutation ClearCart($cartId: String!) {
    clearCart(cartId: $cartId) {
      ... on ClearCartSuccess {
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
