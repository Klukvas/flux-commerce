import { gql } from 'urql';

const CHECKOUT_FIELDS = `
  id
  cartId
  customerId
  email
  status
  currencyCode
  subtotal
  discountTotal
  shippingTotal
  taxTotal
  grandTotal
  expiresAt
  shippingMethodId
  shippingAddress {
    id
    firstName
    lastName
    line1
    line2
    city
    state
    postalCode
    countryCode
    phone
    company
  }
  billingAddress {
    id
    firstName
    lastName
    line1
    line2
    city
    state
    postalCode
    countryCode
    phone
    company
  }
  steps {
    id
    step
    status
    completedAt
  }
`;

export const CREATE_CHECKOUT_MUTATION = gql`
  mutation CreateCheckout($input: CreateCheckoutInput!) {
    createCheckout(input: $input) {
      __typename
      ... on CreateCheckoutSuccess {
        checkout {
          ${CHECKOUT_FIELDS}
        }
      }
      ... on GqlCheckoutError {
        message
        code
        reason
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

export const SET_CHECKOUT_EMAIL_MUTATION = gql`
  mutation SetCheckoutEmail($input: SetCheckoutEmailInput!) {
    setCheckoutEmail(input: $input) {
      __typename
      ... on CheckoutStepSuccess {
        checkout {
          ${CHECKOUT_FIELDS}
        }
      }
      ... on GqlCheckoutError {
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

export const SET_SHIPPING_ADDRESS_MUTATION = gql`
  mutation SetShippingAddress($input: SetAddressInput!) {
    setShippingAddress(input: $input) {
      __typename
      ... on CheckoutStepSuccess {
        checkout {
          ${CHECKOUT_FIELDS}
        }
      }
      ... on GqlCheckoutError {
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

export const SELECT_SHIPPING_METHOD_MUTATION = gql`
  mutation SelectShippingMethod($input: SelectShippingMethodInput!) {
    selectShippingMethod(input: $input) {
      __typename
      ... on CheckoutStepSuccess {
        checkout {
          ${CHECKOUT_FIELDS}
        }
      }
      ... on GqlCheckoutError {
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

export const FINALIZE_CHECKOUT_MUTATION = gql`
  mutation FinalizeCheckout($input: FinalizeCheckoutInput!) {
    finalizeCheckout(input: $input) {
      __typename
      ... on FinalizeCheckoutSuccess {
        order {
          id
          number
          status
          email
          currencyCode
          subtotal
          discountTotal
          shippingTotal
          taxTotal
          grandTotal
          placedAt
        }
        paymentIntent {
          id
          orderId
          provider
          amount
          currencyCode
          status
          externalId
        }
      }
      ... on GqlCheckoutError {
        message
        code
        reason
      }
      ... on GqlInsufficientStockError {
        message
        code
        available
        requested
        variantId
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

export const CHECKOUT_QUERY = gql`
  query Checkout($id: String!) {
    checkout(id: $id) {
      ${CHECKOUT_FIELDS}
    }
  }
`;

export const AVAILABLE_SHIPPING_METHODS_QUERY = gql`
  query AvailableShippingMethods(
    $countryCode: String!
    $stateCode: String
    $currencyCode: String!
    $subtotal: Int!
  ) {
    availableShippingMethods(
      countryCode: $countryCode
      stateCode: $stateCode
      currencyCode: $currencyCode
      subtotal: $subtotal
    ) {
      shippingMethodId
      name
      description
      carrier
      price
      currencyCode
      minDeliveryDays
      maxDeliveryDays
    }
  }
`;

export const SEARCH_CARRIER_CITIES_QUERY = gql`
  query SearchCarrierCities($input: SearchCitiesInput!) {
    searchCarrierCities(input: $input) {
      name
      ref
      area
    }
  }
`;

export const SEARCH_CARRIER_WAREHOUSES_QUERY = gql`
  query SearchCarrierWarehouses($input: SearchWarehousesInput!) {
    searchCarrierWarehouses(input: $input) {
      ref
      description
      number
      cityRef
    }
  }
`;
