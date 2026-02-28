export const REGISTER_CUSTOMER = `
  mutation RegisterCustomer($input: RegisterInput!) {
    registerCustomer(input: $input) {
      ... on RegisterSuccess {
        __typename
        customer {
          id
          email
          firstName
          lastName
        }
        accessToken
      }
      ... on GqlValidationError {
        __typename
        message
        code
        fields {
          field
          message
        }
      }
      ... on AuthenticationError {
        __typename
        message
        code
      }
    }
  }
`;

export const LOGIN_CUSTOMER = `
  mutation LoginCustomer($input: LoginInput!) {
    loginCustomer(input: $input) {
      ... on LoginSuccess {
        __typename
        customer {
          id
          email
          firstName
          lastName
        }
        accessToken
      }
      ... on AuthenticationError {
        __typename
        message
        code
      }
    }
  }
`;

export const REFRESH_TOKEN = `
  mutation RefreshToken {
    refreshToken {
      ... on RefreshTokenSuccess {
        __typename
        accessToken
      }
      ... on AuthenticationError {
        __typename
        message
        code
      }
    }
  }
`;

export const LOGOUT_CUSTOMER = `
  mutation LogoutCustomer {
    logoutCustomer {
      success
    }
  }
`;

export const ADMIN_LOGIN = `
  mutation AdminLogin($input: LoginInput!) {
    adminLogin(input: $input) {
      ... on AdminLoginSuccess {
        __typename
        admin {
          id
          email
          firstName
          lastName
          roles {
            id
            name
          }
        }
        accessToken
      }
      ... on AuthenticationError {
        __typename
        message
        code
      }
    }
  }
`;

export const ADMIN_REFRESH_TOKEN = `
  mutation AdminRefreshToken {
    adminRefreshToken {
      ... on RefreshTokenSuccess {
        __typename
        accessToken
      }
      ... on AuthenticationError {
        __typename
        message
        code
      }
    }
  }
`;

export const ADMIN_LOGOUT = `
  mutation AdminLogout {
    adminLogout {
      success
    }
  }
`;
