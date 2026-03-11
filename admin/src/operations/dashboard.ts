import { gql } from 'urql';

export const DASHBOARD_PRODUCTS_QUERY = gql`
  query DashboardProducts {
    products(first: 0) {
      totalCount
    }
  }
`;

export const DASHBOARD_ORDERS_QUERY = gql`
  query DashboardOrders {
    adminOrders(input: { first: 5 }) {
      totalCount
      edges {
        node {
          id
          number
          status
          grandTotal
          currencyCode
          placedAt
        }
      }
    }
  }
`;

export const DASHBOARD_CURRENCIES_QUERY = gql`
  query DashboardCurrencies {
    currencies {
      code
    }
  }
`;
