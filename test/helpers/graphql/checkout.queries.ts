export const CREATE_CHECKOUT = `
  mutation CreateCheckout($input: CreateCheckoutInput!) {
    createCheckout(input: $input) {
      ... on CreateCheckoutSuccess {
        __typename
        checkout {
          id
          cartId
          email
          subtotal
          shippingTotal
          taxTotal
          discountTotal
          grandTotal
          currencyCode
          status
          steps { id step status completedAt }
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields { field message }
      }
      ... on GqlCheckoutError {
        __typename
        message
        code
        reason
      }
    }
  }
`;

export const SET_CHECKOUT_EMAIL = `
  mutation SetCheckoutEmail($input: SetCheckoutEmailInput!) {
    setCheckoutEmail(input: $input) {
      ... on CheckoutStepSuccess {
        __typename
        checkout {
          id
          email
          steps { id step status completedAt }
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
      ... on GqlCheckoutError {
        __typename
        message
        reason
      }
    }
  }
`;

export const SET_SHIPPING_ADDRESS = `
  mutation SetShippingAddress($input: SetAddressInput!) {
    setShippingAddress(input: $input) {
      ... on CheckoutStepSuccess {
        __typename
        checkout {
          id
          shippingAddress {
            firstName
            lastName
            line1
            city
            state
            postalCode
            countryCode
          }
          steps { id step status completedAt }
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
      ... on GqlCheckoutError {
        __typename
        message
        reason
      }
    }
  }
`;

export const SET_BILLING_ADDRESS = `
  mutation SetBillingAddress($input: SetAddressInput!) {
    setBillingAddress(input: $input) {
      ... on CheckoutStepSuccess {
        __typename
        checkout {
          id
          billingAddress {
            firstName
            lastName
            line1
            city
            state
            postalCode
            countryCode
          }
          steps { id step status completedAt }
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
      ... on GqlCheckoutError {
        __typename
        message
        reason
      }
    }
  }
`;

export const SELECT_SHIPPING_METHOD = `
  mutation SelectShippingMethod($input: SelectShippingMethodInput!) {
    selectShippingMethod(input: $input) {
      ... on CheckoutStepSuccess {
        __typename
        checkout {
          id
          shippingMethodId
          shippingTotal
          grandTotal
          steps { id step status completedAt }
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
      ... on GqlCheckoutError {
        __typename
        message
        reason
      }
    }
  }
`;

export const FINALIZE_CHECKOUT = `
  mutation FinalizeCheckout($input: FinalizeCheckoutInput!) {
    finalizeCheckout(input: $input) {
      ... on FinalizeCheckoutSuccess {
        __typename
        order {
          id
          status
          subtotal
          shippingTotal
          taxTotal
          discountTotal
          grandTotal
          currencyCode
        }
        paymentIntent {
          id
          orderId
          provider
          externalId
          status
          amount
          currencyCode
        }
      }
      ... on GqlNotFoundError {
        __typename
        message
        entity
        entityId
      }
      ... on GqlCheckoutError {
        __typename
        message
        reason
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

export const CHECKOUT = `
  query Checkout($id: String!) {
    checkout(id: $id) {
      id
      cartId
      email
      shippingAddress {
        firstName
        lastName
        line1
        city
        state
        postalCode
        countryCode
      }
      billingAddress {
        firstName
        lastName
        line1
        city
        state
        postalCode
        countryCode
      }
      shippingMethodId
      subtotal
      shippingTotal
      taxTotal
      discountTotal
      grandTotal
      currencyCode
      status
      steps { id step status completedAt }
    }
  }
`;
