import { InventoryResolver } from './inventory.resolver';
import { WarehousesService, WarehouseError } from '../services/warehouses.service';
import { InventoryService, InventoryError } from '../services/inventory.service';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error';

describe('InventoryResolver', () => {
  let resolver: InventoryResolver;
  let warehousesService: jest.Mocked<WarehousesService>;
  let inventoryService: jest.Mocked<InventoryService>;

  const mockWarehouse = {
    id: 'wh-1',
    name: 'Main Warehouse',
    code: 'MAIN',
    address1: '123 Main St',
    isActive: true,
    priority: 0,
  };

  const mockInventoryItem = {
    id: 'ii-1',
    variantId: 'var-1',
    stockLevels: [],
  };

  const mockStockLevel = {
    id: 'sl-1',
    inventoryItemId: 'ii-1',
    warehouseId: 'wh-1',
    onHand: 100,
    reserved: 10,
    available: 90,
  };

  const mockMovement = {
    id: 'mv-1',
    stockLevelId: 'sl-1',
    type: 'RECEIPT',
    quantity: 50,
    createdAt: new Date(),
  };

  const mockReservation = {
    id: 'res-1',
    stockLevelId: 'sl-1',
    quantity: 5,
    status: 'PENDING',
    expiresAt: new Date(),
  };

  beforeEach(() => {
    warehousesService = {
      findAll: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<WarehousesService>;

    inventoryService = {
      getInventoryItem: jest.fn(),
      getStockLevel: jest.fn(),
      getMovements: jest.fn(),
      adjustStock: jest.fn(),
      reserveStock: jest.fn(),
      releaseReservation: jest.fn(),
      ensureInventoryItem: jest.fn(),
      confirmReservation: jest.fn(),
      checkAvailability: jest.fn(),
    } as unknown as jest.Mocked<InventoryService>;

    resolver = new InventoryResolver(warehousesService, inventoryService);
  });

  // ── warehouses query ──────────────────────────────────────

  describe('warehouses', () => {
    it('returns all warehouses from service', async () => {
      warehousesService.findAll.mockResolvedValue([mockWarehouse as never]);

      const result = await resolver.warehouses();

      expect(warehousesService.findAll).toHaveBeenCalled();
      expect(result).toEqual([mockWarehouse]);
    });

    it('returns empty array when no warehouses exist', async () => {
      warehousesService.findAll.mockResolvedValue([]);

      const result = await resolver.warehouses();

      expect(result).toEqual([]);
    });
  });

  // ── inventoryItem query ───────────────────────────────────

  describe('inventoryItem', () => {
    it('returns inventory item by variantId', async () => {
      inventoryService.getInventoryItem.mockResolvedValue(mockInventoryItem as never);

      const result = await resolver.inventoryItem('var-1');

      expect(inventoryService.getInventoryItem).toHaveBeenCalledWith('var-1');
      expect(result).toEqual(mockInventoryItem);
    });

    it('returns null when inventory item not found', async () => {
      inventoryService.getInventoryItem.mockResolvedValue(null);

      const result = await resolver.inventoryItem('missing');

      expect(result).toBeNull();
    });
  });

  // ── stockLevel query ──────────────────────────────────────

  describe('stockLevel', () => {
    it('returns stock level for variant and warehouse', async () => {
      inventoryService.getStockLevel.mockResolvedValue(mockStockLevel as never);

      const result = await resolver.stockLevel('var-1', 'wh-1');

      expect(inventoryService.getStockLevel).toHaveBeenCalledWith('var-1', 'wh-1');
      expect(result).toEqual(mockStockLevel);
    });

    it('returns null when stock level not found', async () => {
      inventoryService.getStockLevel.mockResolvedValue(null);

      const result = await resolver.stockLevel('missing', 'wh-1');

      expect(result).toBeNull();
    });
  });

  // ── inventoryMovements query ──────────────────────────────

  describe('inventoryMovements', () => {
    it('returns movements for a stock level', async () => {
      inventoryService.getMovements.mockResolvedValue([mockMovement as never]);

      const result = await resolver.inventoryMovements('sl-1', undefined);

      expect(inventoryService.getMovements).toHaveBeenCalledWith('sl-1', undefined);
      expect(result).toEqual([mockMovement]);
    });

    it('passes limit to service', async () => {
      inventoryService.getMovements.mockResolvedValue([]);

      await resolver.inventoryMovements('sl-1', 10);

      expect(inventoryService.getMovements).toHaveBeenCalledWith('sl-1', 10);
    });
  });

  // ── createWarehouse mutation ──────────────────────────────

  describe('createWarehouse', () => {
    it('returns warehouse on valid input', async () => {
      warehousesService.create.mockResolvedValue(mockWarehouse as never);

      const result = await resolver.createWarehouse({
        name: 'Main Warehouse',
        code: 'MAIN',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({ warehouse: mockWarehouse }),
      );
    });

    it('returns validation error for empty name', async () => {
      const result = await resolver.createWarehouse({
        name: '',
        code: 'MAIN',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'name' }),
          ]),
        }),
      );
      expect(warehousesService.create).not.toHaveBeenCalled();
    });

    it('returns validation error for empty code', async () => {
      const result = await resolver.createWarehouse({
        name: 'Warehouse',
        code: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'code' }),
          ]),
        }),
      );
      expect(warehousesService.create).not.toHaveBeenCalled();
    });

    it('returns validation error for invalid country code', async () => {
      const result = await resolver.createWarehouse({
        name: 'Warehouse',
        code: 'WH1',
        countryCode: 'USA',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'countryCode' }),
          ]),
        }),
      );
    });

    it('returns validation error on WarehouseError from service', async () => {
      warehousesService.create.mockRejectedValue(
        new WarehouseError('Warehouse with code "MAIN" already exists'),
      );

      const result = await resolver.createWarehouse({
        name: 'Warehouse',
        code: 'MAIN',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Warehouse with code "MAIN" already exists',
          code: 'VALIDATION_ERROR',
          fields: [{ field: 'code', message: 'Warehouse with code "MAIN" already exists' }],
        }),
      );
    });

    it('rethrows non-WarehouseError', async () => {
      warehousesService.create.mockRejectedValue(new Error('DB down'));

      await expect(
        resolver.createWarehouse({ name: 'Warehouse', code: 'WH' } as never),
      ).rejects.toThrow('DB down');
    });
  });

  // ── updateWarehouse mutation ──────────────────────────────

  describe('updateWarehouse', () => {
    it('returns updated warehouse on valid input', async () => {
      const updated = { ...mockWarehouse, name: 'Updated' };
      warehousesService.update.mockResolvedValue(updated as never);

      const result = await resolver.updateWarehouse('wh-1', {
        name: 'Updated',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({ warehouse: updated }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      warehousesService.update.mockResolvedValue(null);

      const result = await resolver.updateWarehouse('missing', {
        name: 'Updated',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Warehouse not found',
          code: 'NOT_FOUND',
          entity: 'Warehouse',
          entityId: 'missing',
        }),
      );
    });

    it('returns validation error for invalid country code', async () => {
      const result = await resolver.updateWarehouse('wh-1', {
        countryCode: 'TOOLONG',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'countryCode' }),
          ]),
        }),
      );
      expect(warehousesService.update).not.toHaveBeenCalled();
    });
  });

  // ── adjustStock mutation ──────────────────────────────────

  describe('adjustStock', () => {
    it('returns stock level on valid input', async () => {
      inventoryService.adjustStock.mockResolvedValue(mockStockLevel as never);

      const result = await resolver.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 10,
        type: 'RECEIPT',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({ stockLevel: mockStockLevel }),
      );
    });

    it('returns validation error for empty variantId', async () => {
      const result = await resolver.adjustStock({
        variantId: '',
        warehouseId: 'wh-1',
        quantity: 10,
        type: 'RECEIPT',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'variantId' }),
          ]),
        }),
      );
      expect(inventoryService.adjustStock).not.toHaveBeenCalled();
    });

    it('returns validation error for invalid type', async () => {
      const result = await resolver.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 10,
        type: 'INVALID_TYPE',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns NOT_FOUND on InventoryError from service', async () => {
      inventoryService.adjustStock.mockRejectedValue(
        new InventoryError('Stock adjustment would result in negative stock for variant var-1'),
      );

      const result = await resolver.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: -999,
        type: 'ADJUSTMENT',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'InventoryItem',
          entityId: 'var-1',
        }),
      );
    });

    it('rethrows non-InventoryError', async () => {
      inventoryService.adjustStock.mockRejectedValue(new Error('Connection lost'));

      await expect(
        resolver.adjustStock({
          variantId: 'var-1',
          warehouseId: 'wh-1',
          quantity: 10,
          type: 'RECEIPT',
        } as never),
      ).rejects.toThrow('Connection lost');
    });
  });

  // ── reserveStock mutation ─────────────────────────────────

  describe('reserveStock', () => {
    it('returns reservation on valid input', async () => {
      inventoryService.reserveStock.mockResolvedValue(mockReservation as never);

      const result = await resolver.reserveStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 5,
        expiresAt: new Date('2027-01-01'),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({ reservation: mockReservation }),
      );
    });

    it('returns validation error for quantity less than 1', async () => {
      const result = await resolver.reserveStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 0,
        expiresAt: new Date('2027-01-01'),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'quantity' }),
          ]),
        }),
      );
      expect(inventoryService.reserveStock).not.toHaveBeenCalled();
    });

    it('returns validation error for empty variantId', async () => {
      const result = await resolver.reserveStock({
        variantId: '',
        warehouseId: 'wh-1',
        quantity: 5,
        expiresAt: new Date('2027-01-01'),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns INSUFFICIENT_STOCK on InsufficientStockError', async () => {
      inventoryService.reserveStock.mockRejectedValue(
        new InsufficientStockError('var-1', 50, 10),
      );

      const result = await resolver.reserveStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 50,
        expiresAt: new Date('2027-01-01'),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'INSUFFICIENT_STOCK',
          variantId: 'var-1',
          requested: 50,
          available: 10,
        }),
      );
    });

    it('returns NOT_FOUND on InventoryError', async () => {
      inventoryService.reserveStock.mockRejectedValue(
        new InventoryError('No stock level found'),
      );

      const result = await resolver.reserveStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 5,
        expiresAt: new Date('2027-01-01'),
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'StockLevel',
          entityId: 'var-1',
        }),
      );
    });

    it('rethrows unknown errors', async () => {
      inventoryService.reserveStock.mockRejectedValue(new Error('Unknown'));

      await expect(
        resolver.reserveStock({
          variantId: 'var-1',
          warehouseId: 'wh-1',
          quantity: 5,
          expiresAt: new Date('2027-01-01'),
        } as never),
      ).rejects.toThrow('Unknown');
    });
  });

  // ── releaseReservation mutation ───────────────────────────

  describe('releaseReservation', () => {
    it('returns released reservation on success', async () => {
      const released = { ...mockReservation, status: 'RELEASED' };
      inventoryService.releaseReservation.mockResolvedValue(released as never);

      const result = await resolver.releaseReservation('res-1');

      expect(inventoryService.releaseReservation).toHaveBeenCalledWith('res-1');
      expect(result).toEqual(
        expect.objectContaining({ reservation: released }),
      );
    });

    it('returns NOT_FOUND when reservation does not exist', async () => {
      inventoryService.releaseReservation.mockResolvedValue(null);

      const result = await resolver.releaseReservation('missing');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Reservation not found',
          code: 'NOT_FOUND',
          entity: 'InventoryReservation',
          entityId: 'missing',
        }),
      );
    });

    it('returns VALIDATION_ERROR on InventoryError', async () => {
      inventoryService.releaseReservation.mockRejectedValue(
        new InventoryError('Cannot release reservation with status RELEASED'),
      );

      const result = await resolver.releaseReservation('res-1');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: [
            { field: 'id', message: 'Cannot release reservation with status RELEASED' },
          ],
        }),
      );
    });

    it('rethrows non-InventoryError', async () => {
      inventoryService.releaseReservation.mockRejectedValue(new Error('Timeout'));

      await expect(resolver.releaseReservation('res-1')).rejects.toThrow('Timeout');
    });
  });
});
