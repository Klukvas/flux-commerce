import { gql } from 'urql';

// ── Warehouses ──────────────────────────────────────────────────────────────

export const WAREHOUSES_QUERY = gql`
  query Warehouses {
    warehouses {
      id
      name
      code
      address1
      address2
      city
      state
      postalCode
      countryCode
      isActive
      priority
      createdAt
      updatedAt
    }
  }
`;

export const CREATE_WAREHOUSE_MUTATION = gql`
  mutation CreateWarehouse($input: CreateWarehouseInput!) {
    createWarehouse(input: $input) {
      __typename
      ... on CreateWarehouseSuccess {
        warehouse {
          id
          name
          code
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

export const UPDATE_WAREHOUSE_MUTATION = gql`
  mutation UpdateWarehouse($id: String!, $input: UpdateWarehouseInput!) {
    updateWarehouse(id: $id, input: $input) {
      __typename
      ... on UpdateWarehouseSuccess {
        warehouse {
          id
          name
          code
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

// ── Variant Search ──────────────────────────────────────────────────────────

export const SEARCH_VARIANTS_QUERY = gql`
  query SearchVariants($query: String!, $limit: Int) {
    searchVariants(query: $query, limit: $limit) {
      id
      sku
      name
      productName
      productId
    }
  }
`;

// ── Inventory Items & Stock ─────────────────────────────────────────────────

export const INVENTORY_ITEM_QUERY = gql`
  query InventoryItem($variantId: String!) {
    inventoryItem(variantId: $variantId) {
      id
      variantId
      trackInventory
      allowBackorder
      stockLevels {
        id
        inventoryItemId
        warehouseId
        onHand
        reserved
        available
      }
    }
  }
`;

export const STOCK_LEVEL_QUERY = gql`
  query StockLevel($variantId: String!, $warehouseId: String!) {
    stockLevel(variantId: $variantId, warehouseId: $warehouseId) {
      id
      inventoryItemId
      warehouseId
      onHand
      reserved
      available
    }
  }
`;

export const INVENTORY_MOVEMENTS_QUERY = gql`
  query InventoryMovements($stockLevelId: String!, $limit: Int) {
    inventoryMovements(stockLevelId: $stockLevelId, limit: $limit) {
      id
      stockLevelId
      type
      quantity
      referenceType
      referenceId
      note
      createdBy
      createdAt
    }
  }
`;

export const ADJUST_STOCK_MUTATION = gql`
  mutation AdjustStock($input: AdjustStockInput!) {
    adjustStock(input: $input) {
      __typename
      ... on AdjustStockSuccess {
        stockLevel {
          id
          onHand
          reserved
          available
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

export const RESERVE_STOCK_MUTATION = gql`
  mutation ReserveStock($input: ReserveStockInput!) {
    reserveStock(input: $input) {
      __typename
      ... on ReserveStockSuccess {
        reservation {
          id
          stockLevelId
          quantity
          status
          expiresAt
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
      ... on GqlInsufficientStockError {
        message
        variantId
        requested
        available
      }
    }
  }
`;

export const RELEASE_RESERVATION_MUTATION = gql`
  mutation ReleaseReservation($id: String!) {
    releaseReservation(id: $id) {
      __typename
      ... on ReleaseReservationSuccess {
        reservation {
          id
          status
        }
      }
      ... on GqlValidationError {
        message
        code
      }
      ... on GqlNotFoundError {
        message
        code
      }
    }
  }
`;
