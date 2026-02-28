export const CREATE_TAX_CATEGORY = `
  mutation CreateTaxCategory($input: CreateTaxCategoryInput!) {
    createTaxCategory(input: $input) {
      ... on CreateTaxCategorySuccess {
        __typename
        taxCategory {
          id
          name
          description
          isDefault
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

export const TAX_CATEGORIES = `
  query TaxCategories {
    taxCategories {
      id
      name
      description
      isDefault
    }
  }
`;

export const CREATE_TAX_ZONE = `
  mutation CreateTaxZone($input: CreateTaxZoneInput!) {
    createTaxZone(input: $input) {
      ... on CreateTaxZoneSuccess {
        __typename
        taxZone {
          id
          name
          countryCodes
          stateCodes
          postalCodePattern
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

export const TAX_ZONES = `
  query TaxZones {
    taxZones {
      id
      name
      countryCodes
      stateCodes
    }
  }
`;

export const CREATE_TAX_RATE = `
  mutation CreateTaxRate($input: CreateTaxRateInput!) {
    createTaxRate(input: $input) {
      ... on CreateTaxRateSuccess {
        __typename
        taxRate {
          id
          name
          rate
          isCompound
          priority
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

export const TAX_RATES = `
  query TaxRates {
    taxRates {
      id
      name
      rate
      isCompound
      priority
    }
  }
`;

export const CREATE_DISCOUNT = `
  mutation CreateDiscount($input: CreateDiscountInput!) {
    createDiscount(input: $input) {
      ... on CreateDiscountSuccess {
        __typename
        discount {
          id
          name
          type
          value
          scope
          isActive
          minimumOrderAmount
          maximumDiscountAmount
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

export const UPDATE_DISCOUNT = `
  mutation UpdateDiscount($id: String!, $input: UpdateDiscountInput!) {
    updateDiscount(id: $id, input: $input) {
      ... on UpdateDiscountSuccess {
        __typename
        discount {
          id
          name
          type
          value
          isActive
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

export const DISCOUNTS = `
  query Discounts($includeInactive: Boolean) {
    discounts(includeInactive: $includeInactive) {
      id
      name
      type
      value
      scope
      isActive
    }
  }
`;

export const CREATE_COUPON = `
  mutation CreateCoupon($input: CreateCouponInput!) {
    createCoupon(input: $input) {
      ... on CreateCouponSuccess {
        __typename
        coupon {
          id
          code
          isActive
          usageLimit
          usageCount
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

export const DEACTIVATE_COUPON = `
  mutation DeactivateCoupon($id: String!) {
    deactivateCoupon(id: $id) {
      ... on DeactivateCouponSuccess {
        __typename
        coupon {
          id
          code
          isActive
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

export const COUPONS = `
  query Coupons {
    coupons {
      id
      code
      isActive
      usageLimit
      usageCount
    }
  }
`;
