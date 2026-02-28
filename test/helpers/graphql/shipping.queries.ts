export const CREATE_SHIPPING_ZONE = `
  mutation CreateShippingZone($input: CreateShippingZoneInput!) {
    createShippingZone(input: $input) {
      ... on CreateShippingZoneSuccess {
        __typename
        shippingZone {
          id
          name
          countryCodes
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

export const SHIPPING_ZONES = `
  query ShippingZones {
    shippingZones {
      id
      name
      countryCodes
      stateCodes
      postalCodePatterns
    }
  }
`;

export const CREATE_SHIPPING_METHOD = `
  mutation CreateShippingMethod($input: CreateShippingMethodInput!) {
    createShippingMethod(input: $input) {
      ... on CreateShippingMethodSuccess {
        __typename
        shippingMethod {
          id
          name
          description
          carrier
          isActive
          minDeliveryDays
          maxDeliveryDays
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

export const CREATE_SHIPPING_RATE = `
  mutation CreateShippingRate($input: CreateShippingRateInput!) {
    createShippingRate(input: $input) {
      ... on CreateShippingRateSuccess {
        __typename
        shippingRate {
          id
          shippingMethodId
          shippingZoneId
          minOrderAmount
          maxOrderAmount
          price
          currencyCode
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

export const AVAILABLE_SHIPPING_METHODS = `
  query AvailableShippingMethods(
    $countryCode: String!
    $subtotal: Int!
    $currencyCode: String!
    $stateCode: String
  ) {
    availableShippingMethods(
      countryCode: $countryCode
      subtotal: $subtotal
      currencyCode: $currencyCode
      stateCode: $stateCode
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

export const CREATE_FULFILLMENT = `
  mutation CreateFulfillment($input: CreateFulfillmentInput!) {
    createFulfillment(input: $input) {
      ... on CreateFulfillmentSuccess {
        __typename
        fulfillment {
          id
          orderId
          status
          trackingNumber
          trackingUrl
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

export const UPDATE_FULFILLMENT_STATUS = `
  mutation UpdateFulfillmentStatus($fulfillmentId: String!, $status: FulfillmentStatus!) {
    updateFulfillmentStatus(fulfillmentId: $fulfillmentId, status: $status) {
      ... on UpdateFulfillmentStatusSuccess {
        __typename
        fulfillment {
          id
          orderId
          status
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
