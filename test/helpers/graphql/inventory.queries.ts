export const CREATE_WAREHOUSE = `
  mutation CreateWarehouse($input: CreateWarehouseInput!) {
    createWarehouse(input: $input) {
      ... on CreateWarehouseSuccess {
        __typename
        warehouse {
          id
          name
          code
          address1
          city
          state
          postalCode
          countryCode
          isActive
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

export const WAREHOUSES = `
  query Warehouses {
    warehouses {
      id
      name
      code
      address1
      city
      countryCode
      isActive
      priority
    }
  }
`;

export const UPDATE_WAREHOUSE = `
  mutation UpdateWarehouse($id: String!, $input: UpdateWarehouseInput!) {
    updateWarehouse(id: $id, input: $input) {
      ... on UpdateWarehouseSuccess {
        __typename
        warehouse {
          id
          name
          code
          isActive
          priority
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

export const ADJUST_STOCK = `
  mutation AdjustStock($input: AdjustStockInput!) {
    adjustStock(input: $input) {
      ... on AdjustStockSuccess {
        __typename
        stockLevel {
          id
          inventoryItemId
          warehouseId
          onHand
          reserved
          available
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

export const STOCK_LEVEL = `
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

export const RESERVE_STOCK = `
  mutation ReserveStock($input: ReserveStockInput!) {
    reserveStock(input: $input) {
      ... on ReserveStockSuccess {
        __typename
        reservation {
          id
          stockLevelId
          quantity
          status
          expiresAt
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
      ... on GqlInsufficientStockError {
        __typename
        message
        variantId
        requested
        available
      }
    }
  }
`;

export const RELEASE_RESERVATION = `
  mutation ReleaseReservation($id: String!) {
    releaseReservation(id: $id) {
      ... on ReleaseReservationSuccess {
        __typename
        reservation {
          id
          status
        }
      }
      ... on GqlValidationError {
        __typename
        message
        code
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

export const INVENTORY_MOVEMENTS = `
  query InventoryMovements($stockLevelId: String!, $limit: Int) {
    inventoryMovements(stockLevelId: $stockLevelId, limit: $limit) {
      id
      stockLevelId
      type
      quantity
      referenceType
      referenceId
      note
      createdAt
    }
  }
`;
