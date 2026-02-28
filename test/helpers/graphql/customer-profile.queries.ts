export const ME = `
  query Me {
    me {
      id
      email
      firstName
      lastName
      phone
    }
  }
`;

export const UPDATE_MY_PROFILE = `
  mutation UpdateMyProfile($input: UpdateProfileInput!) {
    updateMyProfile(input: $input) {
      ... on UpdateProfileSuccess {
        __typename
        profile {
          id
          email
          firstName
          lastName
          phone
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

export const ADD_ADDRESS = `
  mutation AddAddress($input: CreateAddressInput!) {
    addAddress(input: $input) {
      ... on AddAddressSuccess {
        __typename
        address {
          id
          label
          firstName
          lastName
          line1
          line2
          city
          state
          postalCode
          countryCode
          phone
          isDefaultShipping
          isDefaultBilling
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

export const MY_ADDRESSES = `
  query MyAddresses {
    myAddresses {
      id
      label
      firstName
      lastName
      line1
      line2
      city
      state
      postalCode
      countryCode
      phone
      isDefaultShipping
      isDefaultBilling
    }
  }
`;

export const UPDATE_ADDRESS = `
  mutation UpdateAddress($id: String!, $input: UpdateAddressInput!) {
    updateAddress(id: $id, input: $input) {
      ... on UpdateAddressSuccess {
        __typename
        address {
          id
          label
          firstName
          lastName
          line1
          city
          state
          postalCode
          countryCode
          isDefaultShipping
          isDefaultBilling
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

export const DELETE_ADDRESS = `
  mutation DeleteAddress($id: String!) {
    deleteAddress(id: $id) {
      ... on DeleteAddressSuccess {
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

export const UPDATE_MY_PREFERENCES = `
  mutation UpdateMyPreferences($input: UpdatePreferencesInput!) {
    updateMyPreferences(input: $input) {
      ... on UpdatePreferencesSuccess {
        __typename
        preferences {
          id
          locale
          currencyCode
          marketingOptIn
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
