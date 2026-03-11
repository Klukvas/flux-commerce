import { gql } from 'urql';

// ── Shipping Zones ──────────────────────────────────────────────────────────

export const SHIPPING_ZONES_QUERY = gql`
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

export const CREATE_SHIPPING_ZONE_MUTATION = gql`
  mutation CreateShippingZone($input: CreateShippingZoneInput!) {
    createShippingZone(input: $input) {
      __typename
      ... on CreateShippingZoneSuccess {
        shippingZone {
          id
          name
          countryCodes
          stateCodes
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

// ── Shipping Methods ────────────────────────────────────────────────────────

export const SHIPPING_METHODS_QUERY = gql`
  query ShippingMethods {
    shippingMethods {
      id
      name
      description
      carrier
      isActive
      minDeliveryDays
      maxDeliveryDays
    }
  }
`;

export const CREATE_SHIPPING_METHOD_MUTATION = gql`
  mutation CreateShippingMethod($input: CreateShippingMethodInput!) {
    createShippingMethod(input: $input) {
      __typename
      ... on CreateShippingMethodSuccess {
        shippingMethod {
          id
          name
          carrier
          isActive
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

// ── Shipping Rates ──────────────────────────────────────────────────────────

export const SHIPPING_RATES_QUERY = gql`
  query ShippingRates {
    shippingRates {
      id
      shippingMethodId
      shippingZoneId
      minOrderAmount
      maxOrderAmount
      price
      currencyCode
    }
  }
`;

export const CREATE_SHIPPING_RATE_MUTATION = gql`
  mutation CreateShippingRate($input: CreateShippingRateInput!) {
    createShippingRate(input: $input) {
      __typename
      ... on CreateShippingRateSuccess {
        shippingRate {
          id
          shippingMethodId
          shippingZoneId
          price
          currencyCode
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

// ── Carrier Operations ─────────────────────────────────────────────────────

export const SEARCH_CARRIER_CITIES = gql`
  query SearchCarrierCities($input: SearchCitiesInput!) {
    searchCarrierCities(input: $input) {
      ref
      name
      area
    }
  }
`;

export const SEARCH_CARRIER_WAREHOUSES = gql`
  query SearchCarrierWarehouses($input: SearchWarehousesInput!) {
    searchCarrierWarehouses(input: $input) {
      ref
      description
      number
      cityRef
    }
  }
`;

export const GET_CARRIER_RATES = gql`
  query GetCarrierRates($input: GetCarrierRatesInput!) {
    getCarrierRates(input: $input) {
      cost
      estimatedDays
      serviceType
      description
    }
  }
`;

export const TRACK_SHIPMENT = gql`
  query TrackShipment($carrier: String!, $trackingNumber: String!) {
    trackShipment(carrier: $carrier, trackingNumber: $trackingNumber) {
      status
      statusCode
      deliveryDate
      receivedBy
    }
  }
`;

export const CREATE_SHIPMENT = gql`
  mutation CreateShipment($input: CreateShipmentInput!) {
    createShipment(input: $input) {
      __typename
      ... on CreateShipmentSuccess {
        trackingNumber
        estimatedDeliveryDate
        cost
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
        entity
        entityId
      }
    }
  }
`;
