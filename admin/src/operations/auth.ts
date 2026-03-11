import { gql } from 'urql';

export const ADMIN_LOGIN_MUTATION = gql`
  mutation AdminLogin($input: LoginInput!) {
    adminLogin(input: $input) {
      __typename
      ... on AdminLoginSuccess {
        admin {
          id
          email
          firstName
          lastName
          roles {
            id
            name
          }
          createdAt
        }
        accessToken
      }
      ... on AuthenticationError {
        message
        code
      }
    }
  }
`;

export const ADMIN_REFRESH_TOKEN_MUTATION = gql`
  mutation AdminRefreshToken {
    adminRefreshToken {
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

export const ADMIN_LOGOUT_MUTATION = gql`
  mutation AdminLogout {
    adminLogout {
      success
    }
  }
`;
