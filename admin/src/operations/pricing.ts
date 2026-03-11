import { gql } from 'urql';

// ── Currencies ──────────────────────────────────────────────────────────────

export const CURRENCIES_QUERY = gql`
  query Currencies {
    currencies {
      code
      name
      symbol
      decimalPlaces
      isActive
    }
  }
`;

export const CREATE_CURRENCY_MUTATION = gql`
  mutation CreateCurrency($input: CreateCurrencyInput!) {
    createCurrency(input: $input) {
      __typename
      ... on CreateCurrencySuccess {
        currency {
          code
          name
          symbol
          decimalPlaces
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

export const UPDATE_CURRENCY_MUTATION = gql`
  mutation UpdateCurrency($code: String!, $input: UpdateCurrencyInput!) {
    updateCurrency(code: $code, input: $input) {
      __typename
      ... on UpdateCurrencySuccess {
        currency {
          code
          name
          symbol
          decimalPlaces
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
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const DELETE_CURRENCY_MUTATION = gql`
  mutation DeleteCurrency($code: String!) {
    deleteCurrency(code: $code) {
      __typename
      ... on DeleteCurrencySuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

// ── Price Lists ─────────────────────────────────────────────────────────────

export const PRICE_LISTS_QUERY = gql`
  query PriceLists {
    priceLists {
      id
      name
      description
      currencyCode
      isDefault
      priority
      startsAt
      endsAt
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_PRICE_LIST_MUTATION = gql`
  mutation CreatePriceList($input: CreatePriceListInput!) {
    createPriceList(input: $input) {
      __typename
      ... on CreatePriceListSuccess {
        priceList {
          id
          name
          currencyCode
          isDefault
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

export const UPDATE_PRICE_LIST_MUTATION = gql`
  mutation UpdatePriceList($id: String!, $input: CreatePriceListInput!) {
    updatePriceList(id: $id, input: $input) {
      __typename
      ... on UpdatePriceListSuccess {
        priceList {
          id
          name
          currencyCode
          isDefault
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

export const DELETE_PRICE_LIST_MUTATION = gql`
  mutation DeletePriceList($id: String!) {
    deletePriceList(id: $id) {
      __typename
      ... on DeletePriceListSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

// ── Discounts ───────────────────────────────────────────────────────────────

export const DISCOUNTS_QUERY = gql`
  query Discounts($includeInactive: Boolean) {
    discounts(includeInactive: $includeInactive) {
      id
      name
      type
      value
      scope
      minimumOrderAmount
      maximumDiscountAmount
      startsAt
      endsAt
      isActive
      metadata
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_DISCOUNT_MUTATION = gql`
  mutation CreateDiscount($input: CreateDiscountInput!) {
    createDiscount(input: $input) {
      __typename
      ... on CreateDiscountSuccess {
        discount {
          id
          name
          type
          value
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

export const UPDATE_DISCOUNT_MUTATION = gql`
  mutation UpdateDiscount($id: String!, $input: UpdateDiscountInput!) {
    updateDiscount(id: $id, input: $input) {
      __typename
      ... on UpdateDiscountSuccess {
        discount {
          id
          name
          type
          value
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
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

export const DELETE_DISCOUNT_MUTATION = gql`
  mutation DeleteDiscount($id: String!) {
    deleteDiscount(id: $id) {
      __typename
      ... on DeleteDiscountSuccess {
        success
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;

// ── Coupons ─────────────────────────────────────────────────────────────────

export const COUPONS_QUERY = gql`
  query Coupons {
    coupons {
      id
      discountId
      code
      usageLimit
      usageCount
      usageLimitPerCustomer
      isActive
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_COUPON_MUTATION = gql`
  mutation CreateCoupon($input: CreateCouponInput!) {
    createCoupon(input: $input) {
      __typename
      ... on CreateCouponSuccess {
        coupon {
          id
          code
          discountId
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

export const DEACTIVATE_COUPON_MUTATION = gql`
  mutation DeactivateCoupon($id: String!) {
    deactivateCoupon(id: $id) {
      __typename
      ... on DeactivateCouponSuccess {
        coupon {
          id
          code
          isActive
        }
      }
      ... on GqlNotFoundError {
        message
        code
      }
      ... on GqlCouponError {
        reason
        code
      }
    }
  }
`;

// ── Tax ─────────────────────────────────────────────────────────────────────

export const TAX_CATEGORIES_QUERY = gql`
  query TaxCategories {
    taxCategories {
      id
      name
      description
      isDefault
    }
  }
`;

export const TAX_ZONES_QUERY = gql`
  query TaxZones {
    taxZones {
      id
      name
      countryCodes
      stateCodes
      postalCodePattern
    }
  }
`;

export const TAX_RATES_QUERY = gql`
  query TaxRates {
    taxRates {
      id
      taxCategoryId
      taxZoneId
      name
      rate
      isCompound
      priority
    }
  }
`;

export const CREATE_TAX_CATEGORY_MUTATION = gql`
  mutation CreateTaxCategory($input: CreateTaxCategoryInput!) {
    createTaxCategory(input: $input) {
      __typename
      ... on CreateTaxCategorySuccess {
        taxCategory {
          id
          name
          description
          isDefault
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

export const CREATE_TAX_ZONE_MUTATION = gql`
  mutation CreateTaxZone($input: CreateTaxZoneInput!) {
    createTaxZone(input: $input) {
      __typename
      ... on CreateTaxZoneSuccess {
        taxZone {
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

export const CREATE_TAX_RATE_MUTATION = gql`
  mutation CreateTaxRate($input: CreateTaxRateInput!) {
    createTaxRate(input: $input) {
      __typename
      ... on CreateTaxRateSuccess {
        taxRate {
          id
          name
          rate
          taxCategoryId
          taxZoneId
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
