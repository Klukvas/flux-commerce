import { gql } from 'urql';

export const CUSTOMER_LOGIN_MUTATION = gql`
  mutation LoginCustomer($input: LoginInput!) {
    loginCustomer(input: $input) {
      __typename
      ... on LoginSuccess {
        accessToken
        customer {
          id
          email
          firstName
          lastName
          phone
          createdAt
          updatedAt
        }
      }
      ... on AuthenticationError {
        message
        code
      }
    }
  }
`;

export const CUSTOMER_REGISTER_MUTATION = gql`
  mutation RegisterCustomer($input: RegisterInput!) {
    registerCustomer(input: $input) {
      __typename
      ... on RegisterSuccess {
        accessToken
        customer {
          id
          email
          firstName
          lastName
          phone
          createdAt
          updatedAt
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
      ... on AuthenticationError {
        message
        code
      }
    }
  }
`;

export const CUSTOMER_LOGOUT_MUTATION = gql`
  mutation LogoutCustomer {
    logoutCustomer {
      success
    }
  }
`;

export const CUSTOMER_REFRESH_TOKEN_MUTATION = gql`
  mutation RefreshToken {
    refreshToken {
      __typename
      ... on RefreshTokenSuccess {
        accessToken
      }
      ... on AuthenticationError {
        message
        code
      }
    }
  }
`;

export const REQUEST_PASSWORD_RESET_MUTATION = gql`
  mutation RequestPasswordReset($email: String!) {
    requestPasswordReset(email: $email) {
      success
    }
  }
`;

export const RESET_PASSWORD_MUTATION = gql`
  mutation ResetPassword($input: ResetPasswordInput!) {
    resetPassword(input: $input) {
      __typename
      ... on ResetPasswordSuccess {
        success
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

export const ME_QUERY = gql`
  query Me {
    me {
      id
      email
      firstName
      lastName
      phone
      createdAt
      updatedAt
      addresses {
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
        label
        isDefaultShipping
        isDefaultBilling
        createdAt
        updatedAt
      }
      preferences {
        id
        locale
        currencyCode
        marketingOptIn
        preferencesJson
        createdAt
        updatedAt
      }
    }
  }
`;

export const UPDATE_PROFILE_MUTATION = gql`
  mutation UpdateMyProfile($input: UpdateProfileInput!) {
    updateMyProfile(input: $input) {
      __typename
      ... on UpdateProfileSuccess {
        profile {
          id
          email
          firstName
          lastName
          phone
          createdAt
          updatedAt
        }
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

export const MY_ADDRESSES_QUERY = gql`
  query MyAddresses {
    myAddresses {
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
      label
      isDefaultShipping
      isDefaultBilling
      createdAt
      updatedAt
    }
  }
`;

export const ADD_ADDRESS_MUTATION = gql`
  mutation AddAddress($input: CreateAddressInput!) {
    addAddress(input: $input) {
      __typename
      ... on AddAddressSuccess {
        address {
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
          label
          isDefaultShipping
          isDefaultBilling
          createdAt
          updatedAt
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

export const UPDATE_ADDRESS_MUTATION = gql`
  mutation UpdateAddress($id: String!, $input: UpdateAddressInput!) {
    updateAddress(id: $id, input: $input) {
      __typename
      ... on UpdateAddressSuccess {
        address {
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
          label
          isDefaultShipping
          isDefaultBilling
          createdAt
          updatedAt
        }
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

export const DELETE_ADDRESS_MUTATION = gql`
  mutation DeleteAddress($id: String!) {
    deleteAddress(id: $id) {
      __typename
      ... on DeleteAddressSuccess {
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
