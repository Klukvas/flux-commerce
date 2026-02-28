import { InventoryService, InventoryError } from './inventory.service';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error';
import { PrismaService } from '../../../common/database/prisma.service';
import { EventOutboxService } from '../../events/services/event-outbox.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: jest.Mocked<PrismaService>;
  let outboxService: jest.Mocked<EventOutboxService>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockTx: any;

  const mockInventoryItem = {
    id: 'inv-1',
    variantId: 'var-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockStockLevel = {
    id: 'sl-1',
    inventoryItemId: 'inv-1',
    warehouseId: 'wh-1',
    onHand: 100,
    reserved: 10,
    available: 90,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockReservation = {
    id: 'res-1',
    stockLevelId: 'sl-1',
    quantity: 5,
    status: 'PENDING',
    expiresAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockTx = {
      inventoryItem: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      stockLevel: {
        upsert: jest.fn(),
        update: jest.fn(),
      },
      inventoryMovement: {
        create: jest.fn(),
      },
      inventoryReservation: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    prisma = {
      inventoryItem: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      stockLevel: {
        findUnique: jest.fn(),
      },
      inventoryMovement: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
    } as unknown as jest.Mocked<PrismaService>;

    outboxService = {
      create: jest.fn().mockResolvedValue({ id: 'outbox-1' }),
    } as unknown as jest.Mocked<EventOutboxService>;

    service = new InventoryService(prisma, outboxService);
  });

  describe('ensureInventoryItem', () => {
    it('should return existing inventory item', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(mockInventoryItem);

      const result = await service.ensureInventoryItem('var-1');
      expect(result).toEqual(mockInventoryItem);
      expect(prisma.inventoryItem.create).not.toHaveBeenCalled();
    });

    it('should create inventory item when it does not exist', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.inventoryItem.create as jest.Mock).mockResolvedValue(mockInventoryItem);

      const result = await service.ensureInventoryItem('var-1');
      expect(result).toEqual(mockInventoryItem);
      expect(prisma.inventoryItem.create).toHaveBeenCalledWith({
        data: { variantId: 'var-1' },
      });
    });
  });

  describe('adjustStock', () => {
    it('should upsert (create) stock level and movement when none exists', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      const newStockLevel = {
        ...mockStockLevel,
        onHand: 50,
        reserved: 0,
        available: 50,
      };
      mockTx.stockLevel.upsert.mockResolvedValue(newStockLevel);
      mockTx.inventoryMovement.create.mockResolvedValue({});

      const result = await service.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 50,
        type: 'ADJUSTMENT',
      });

      expect(result).toEqual(newStockLevel);
      expect(mockTx.stockLevel.upsert).toHaveBeenCalledWith({
        where: {
          inventoryItemId_warehouseId: {
            inventoryItemId: 'inv-1',
            warehouseId: 'wh-1',
          },
        },
        create: {
          inventoryItemId: 'inv-1',
          warehouseId: 'wh-1',
          onHand: 50,
          reserved: 0,
          available: 50,
        },
        update: {
          onHand: { increment: 50 },
          available: { increment: 50 },
        },
      });
      expect(mockTx.inventoryMovement.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: newStockLevel.id,
          type: 'ADJUSTMENT',
          quantity: 50,
          referenceType: undefined,
          referenceId: undefined,
          note: undefined,
        },
      });
    });

    it('should upsert (update) existing stock level on adjustment', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      const updatedStockLevel = {
        ...mockStockLevel,
        onHand: 120,
        available: 110,
      };
      mockTx.stockLevel.upsert.mockResolvedValue(updatedStockLevel);
      mockTx.inventoryMovement.create.mockResolvedValue({});

      const result = await service.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 20,
        type: 'RECEIPT',
        referenceType: 'PO',
        referenceId: 'po-1',
        note: 'Received shipment',
      });

      expect(result).toEqual(updatedStockLevel);
      expect(mockTx.stockLevel.upsert).toHaveBeenCalledWith({
        where: {
          inventoryItemId_warehouseId: {
            inventoryItemId: 'inv-1',
            warehouseId: 'wh-1',
          },
        },
        create: {
          inventoryItemId: 'inv-1',
          warehouseId: 'wh-1',
          onHand: 20,
          reserved: 0,
          available: 20,
        },
        update: {
          onHand: { increment: 20 },
          available: { increment: 20 },
        },
      });
      expect(mockTx.inventoryMovement.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: updatedStockLevel.id,
          type: 'RECEIPT',
          quantity: 20,
          referenceType: 'PO',
          referenceId: 'po-1',
          note: 'Received shipment',
        },
      });
    });

    it('should use atomic increment for negative quantity adjustment', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      const updatedStockLevel = {
        ...mockStockLevel,
        onHand: 90,
        available: 80,
      };
      mockTx.stockLevel.upsert.mockResolvedValue(updatedStockLevel);
      mockTx.inventoryMovement.create.mockResolvedValue({});

      const result = await service.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: -10,
        type: 'ADJUSTMENT',
      });

      expect(result).toEqual(updatedStockLevel);
      expect(mockTx.stockLevel.upsert).toHaveBeenCalledWith({
        where: {
          inventoryItemId_warehouseId: {
            inventoryItemId: 'inv-1',
            warehouseId: 'wh-1',
          },
        },
        create: {
          inventoryItemId: 'inv-1',
          warehouseId: 'wh-1',
          onHand: -10,
          reserved: 0,
          available: -10,
        },
        update: {
          onHand: { increment: -10 },
          available: { increment: -10 },
        },
      });
    });

    it('should throw InventoryError when adjustment would result in negative stock', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      // Simulate Prisma returning negative values after the atomic increment
      mockTx.stockLevel.upsert.mockResolvedValue({
        ...mockStockLevel,
        onHand: -5,
        available: -5,
      });

      await expect(
        service.adjustStock({
          variantId: 'var-1',
          warehouseId: 'wh-1',
          quantity: -105,
          type: 'ADJUSTMENT',
        }),
      ).rejects.toThrow(InventoryError);
      await expect(
        service.adjustStock({
          variantId: 'var-1',
          warehouseId: 'wh-1',
          quantity: -105,
          type: 'ADJUSTMENT',
        }),
      ).rejects.toThrow('Stock adjustment would result in negative stock for variant var-1');
    });

    it('should create inventory item in transaction if it does not exist', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(null);
      mockTx.inventoryItem.create.mockResolvedValue(mockInventoryItem);
      mockTx.stockLevel.upsert.mockResolvedValue({
        ...mockStockLevel,
        onHand: 10,
        reserved: 0,
        available: 10,
      });
      mockTx.inventoryMovement.create.mockResolvedValue({});

      await service.adjustStock({
        variantId: 'var-1',
        warehouseId: 'wh-1',
        quantity: 10,
        type: 'ADJUSTMENT',
      });

      expect(mockTx.inventoryItem.create).toHaveBeenCalledWith({
        data: { variantId: 'var-1' },
      });
    });
  });

  describe('reserveStock', () => {
    const expiresAt = new Date('2026-03-01T00:00:00Z');

    it('should reserve stock successfully using atomic operators', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      mockTx.$queryRaw.mockResolvedValue([mockStockLevel]);
      mockTx.stockLevel.update.mockResolvedValue({
        ...mockStockLevel,
        available: 85,
        reserved: 15,
      });
      const reservation = { ...mockReservation, quantity: 5, expiresAt };
      mockTx.inventoryReservation.create.mockResolvedValue(reservation);

      const result = await service.reserveStock('var-1', 'wh-1', 5, expiresAt);

      expect(result).toEqual(reservation);
      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          available: { decrement: 5 },
          reserved: { increment: 5 },
        },
      });
      expect(mockTx.inventoryReservation.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: 'sl-1',
          quantity: 5,
          status: 'PENDING',
          expiresAt,
        },
      });
    });

    it('should throw InventoryError when inventory item not found', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(null);

      await expect(service.reserveStock('missing-var', 'wh-1', 5, expiresAt)).rejects.toThrow(
        InventoryError,
      );
      await expect(service.reserveStock('missing-var', 'wh-1', 5, expiresAt)).rejects.toThrow(
        'Inventory item not found for variant missing-var',
      );
    });

    it('should throw InventoryError when no stock level found', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      mockTx.$queryRaw.mockResolvedValue([]);

      await expect(service.reserveStock('var-1', 'wh-1', 5, expiresAt)).rejects.toThrow(
        InventoryError,
      );
      await expect(service.reserveStock('var-1', 'wh-1', 5, expiresAt)).rejects.toThrow(
        'No stock level found for variant var-1 at warehouse wh-1',
      );
    });

    it('should throw InsufficientStockError when available stock is less than requested', async () => {
      const lowStock = { ...mockStockLevel, available: 3 };
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      mockTx.$queryRaw.mockResolvedValue([lowStock]);

      await expect(service.reserveStock('var-1', 'wh-1', 10, expiresAt)).rejects.toThrow(
        InsufficientStockError,
      );

      try {
        await service.reserveStock('var-1', 'wh-1', 10, expiresAt);
      } catch (error) {
        expect(error).toBeInstanceOf(InsufficientStockError);
        const stockError = error as InsufficientStockError;
        expect(stockError.variantId).toBe('var-1');
        expect(stockError.requested).toBe(10);
        expect(stockError.available).toBe(3);
      }
    });

    it('should use FOR UPDATE locking via $queryRaw', async () => {
      mockTx.inventoryItem.findUnique.mockResolvedValue(mockInventoryItem);
      mockTx.$queryRaw.mockResolvedValue([mockStockLevel]);
      mockTx.stockLevel.update.mockResolvedValue(mockStockLevel);
      mockTx.inventoryReservation.create.mockResolvedValue(mockReservation);

      await service.reserveStock('var-1', 'wh-1', 5, expiresAt);

      expect(mockTx.$queryRaw).toHaveBeenCalled();
    });
  });

  describe('confirmReservation', () => {
    it('should confirm a pending reservation using atomic operators and create movement', async () => {
      const reservationWithStockLevel = {
        ...mockReservation,
        status: 'PENDING',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(reservationWithStockLevel);
      mockTx.stockLevel.update.mockResolvedValue({
        ...mockStockLevel,
        onHand: 95,
        reserved: 5,
      });
      mockTx.inventoryMovement.create.mockResolvedValue({});
      const confirmedReservation = { ...mockReservation, status: 'CONFIRMED' };
      mockTx.inventoryReservation.update.mockResolvedValue(confirmedReservation);

      const result = await service.confirmReservation('res-1');

      expect(result).toEqual(confirmedReservation);
      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          onHand: { decrement: 5 },
          reserved: { decrement: 5 },
        },
      });
      expect(mockTx.inventoryMovement.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: 'sl-1',
          type: 'SALE',
          quantity: -5,
          referenceType: 'reservation',
          referenceId: 'res-1',
          note: 'Confirmed reservation res-1',
        },
      });
      expect(mockTx.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res-1' },
        data: { status: 'CONFIRMED' },
      });
    });

    it('should return null when reservation does not exist', async () => {
      mockTx.inventoryReservation.findUnique.mockResolvedValue(null);

      const result = await service.confirmReservation('missing');
      expect(result).toBeNull();
    });

    it('should throw InventoryError when reservation is not pending', async () => {
      const confirmedReservation = {
        ...mockReservation,
        status: 'CONFIRMED',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(confirmedReservation);

      await expect(service.confirmReservation('res-1')).rejects.toThrow(InventoryError);
      await expect(service.confirmReservation('res-1')).rejects.toThrow(
        'Cannot confirm reservation with status CONFIRMED',
      );
    });

    it('should throw InventoryError when reservation is released', async () => {
      const releasedReservation = {
        ...mockReservation,
        status: 'RELEASED',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(releasedReservation);

      await expect(service.confirmReservation('res-1')).rejects.toThrow(
        'Cannot confirm reservation with status RELEASED',
      );
    });

    it('should decrement both onHand and reserved by reservation quantity', async () => {
      const reservationWithStockLevel = {
        ...mockReservation,
        quantity: 20,
        status: 'PENDING',
        stockLevel: { ...mockStockLevel, onHand: 100, reserved: 20 },
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(reservationWithStockLevel);
      mockTx.stockLevel.update.mockResolvedValue({ ...mockStockLevel, onHand: 80, reserved: 0 });
      mockTx.inventoryMovement.create.mockResolvedValue({});
      mockTx.inventoryReservation.update.mockResolvedValue({
        ...mockReservation,
        status: 'CONFIRMED',
      });

      await service.confirmReservation('res-1');

      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          onHand: { decrement: 20 },
          reserved: { decrement: 20 },
        },
      });
    });
  });

  describe('releaseReservation', () => {
    it('should release a PENDING reservation using atomic operators and create movement', async () => {
      const reservationWithStockLevel = {
        ...mockReservation,
        status: 'PENDING',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(reservationWithStockLevel);
      mockTx.stockLevel.update.mockResolvedValue({
        ...mockStockLevel,
        available: 95,
        reserved: 5,
      });
      mockTx.inventoryMovement.create.mockResolvedValue({});
      const releasedReservation = { ...mockReservation, status: 'RELEASED' };
      mockTx.inventoryReservation.update.mockResolvedValue(releasedReservation);

      const result = await service.releaseReservation('res-1');

      expect(result).toEqual(releasedReservation);
      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          available: { increment: 5 },
          reserved: { decrement: 5 },
        },
      });
      expect(mockTx.inventoryMovement.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: 'sl-1',
          type: 'RETURN',
          quantity: 5,
          referenceType: 'reservation',
          referenceId: 'res-1',
          note: 'Released pending reservation res-1',
        },
      });
      expect(mockTx.inventoryReservation.update).toHaveBeenCalledWith({
        where: { id: 'res-1' },
        data: { status: 'RELEASED' },
      });
    });

    it('should release a CONFIRMED reservation restoring onHand and available, and create movement', async () => {
      const confirmedReservation = {
        ...mockReservation,
        status: 'CONFIRMED',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(confirmedReservation);
      mockTx.stockLevel.update.mockResolvedValue({
        ...mockStockLevel,
        onHand: 105,
        available: 95,
      });
      mockTx.inventoryMovement.create.mockResolvedValue({});
      mockTx.inventoryReservation.update.mockResolvedValue({
        ...mockReservation,
        status: 'RELEASED',
      });

      const result = await service.releaseReservation('res-1');

      expect(result?.status).toBe('RELEASED');
      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          onHand: { increment: 5 },
          available: { increment: 5 },
        },
      });
      expect(mockTx.inventoryMovement.create).toHaveBeenCalledWith({
        data: {
          stockLevelId: 'sl-1',
          type: 'RETURN',
          quantity: 5,
          referenceType: 'reservation',
          referenceId: 'res-1',
          note: 'Released confirmed reservation res-1',
        },
      });
    });

    it('should return null when reservation does not exist', async () => {
      mockTx.inventoryReservation.findUnique.mockResolvedValue(null);

      const result = await service.releaseReservation('missing');
      expect(result).toBeNull();
    });

    it('should throw InventoryError when reservation is already released', async () => {
      const releasedReservation = {
        ...mockReservation,
        status: 'RELEASED',
        stockLevel: mockStockLevel,
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(releasedReservation);

      await expect(service.releaseReservation('res-1')).rejects.toThrow(InventoryError);
      await expect(service.releaseReservation('res-1')).rejects.toThrow(
        'Cannot release reservation with status RELEASED',
      );
    });

    it('should restore available and decrement reserved on PENDING release', async () => {
      const reservationWithStockLevel = {
        ...mockReservation,
        quantity: 15,
        status: 'PENDING',
        stockLevel: { ...mockStockLevel, available: 50, reserved: 30 },
      };
      mockTx.inventoryReservation.findUnique.mockResolvedValue(reservationWithStockLevel);
      mockTx.stockLevel.update.mockResolvedValue({
        ...mockStockLevel,
        available: 65,
        reserved: 15,
      });
      mockTx.inventoryMovement.create.mockResolvedValue({});
      mockTx.inventoryReservation.update.mockResolvedValue({
        ...mockReservation,
        status: 'RELEASED',
      });

      await service.releaseReservation('res-1');

      expect(mockTx.stockLevel.update).toHaveBeenCalledWith({
        where: { id: 'sl-1' },
        data: {
          available: { increment: 15 },
          reserved: { decrement: 15 },
        },
      });
    });
  });

  describe('checkAvailability', () => {
    it('should return available true when stock is sufficient', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue({
        ...mockInventoryItem,
        stockLevels: [
          { ...mockStockLevel, available: 50 },
          { ...mockStockLevel, id: 'sl-2', available: 30 },
        ],
      });

      const result = await service.checkAvailability('var-1', 60);
      expect(result).toEqual({ available: true, currentStock: 80 });
    });

    it('should return available false when stock is insufficient', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue({
        ...mockInventoryItem,
        stockLevels: [{ ...mockStockLevel, available: 5 }],
      });

      const result = await service.checkAvailability('var-1', 10);
      expect(result).toEqual({ available: false, currentStock: 5 });
    });

    it('should return available false and zero stock when inventory item not found', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.checkAvailability('missing-var', 1);
      expect(result).toEqual({ available: false, currentStock: 0 });
    });

    it('should sum available stock across all warehouses', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue({
        ...mockInventoryItem,
        stockLevels: [
          { ...mockStockLevel, id: 'sl-1', available: 10 },
          { ...mockStockLevel, id: 'sl-2', available: 20 },
          { ...mockStockLevel, id: 'sl-3', available: 30 },
        ],
      });

      const result = await service.checkAvailability('var-1', 60);
      expect(result).toEqual({ available: true, currentStock: 60 });
    });

    it('should return available true when stock equals requested quantity', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue({
        ...mockInventoryItem,
        stockLevels: [{ ...mockStockLevel, available: 10 }],
      });

      const result = await service.checkAvailability('var-1', 10);
      expect(result).toEqual({ available: true, currentStock: 10 });
    });
  });

  describe('getInventoryItem', () => {
    it('should return inventory item with stock levels', async () => {
      const itemWithLevels = {
        ...mockInventoryItem,
        stockLevels: [mockStockLevel],
      };
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(itemWithLevels);

      const result = await service.getInventoryItem('var-1');
      expect(result).toEqual(itemWithLevels);
      expect(prisma.inventoryItem.findUnique).toHaveBeenCalledWith({
        where: { variantId: 'var-1' },
        include: { stockLevels: true },
      });
    });

    it('should return null when variant does not exist', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.getInventoryItem('missing');
      expect(result).toBeNull();
    });
  });

  describe('getStockLevel', () => {
    it('should return stock level for variant and warehouse', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(mockInventoryItem);
      (prisma.stockLevel.findUnique as jest.Mock).mockResolvedValue(mockStockLevel);

      const result = await service.getStockLevel('var-1', 'wh-1');
      expect(result).toEqual(mockStockLevel);
      expect(prisma.stockLevel.findUnique).toHaveBeenCalledWith({
        where: {
          inventoryItemId_warehouseId: {
            inventoryItemId: 'inv-1',
            warehouseId: 'wh-1',
          },
        },
      });
    });

    it('should return null when inventory item does not exist', async () => {
      (prisma.inventoryItem.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.getStockLevel('missing', 'wh-1');
      expect(result).toBeNull();
      expect(prisma.stockLevel.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('getMovements', () => {
    it('should return movements for stock level with default limit', async () => {
      const mockMovement = {
        id: 'mov-1',
        stockLevelId: 'sl-1',
        type: 'ADJUSTMENT',
        quantity: 10,
        referenceType: null,
        referenceId: null,
        note: null,
        createdAt: new Date(),
      };
      (prisma.inventoryMovement.findMany as jest.Mock).mockResolvedValue([mockMovement]);

      const result = await service.getMovements('sl-1');
      expect(result).toHaveLength(1);
      expect(prisma.inventoryMovement.findMany).toHaveBeenCalledWith({
        where: { stockLevelId: 'sl-1' },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });

    it('should return movements with custom limit', async () => {
      (prisma.inventoryMovement.findMany as jest.Mock).mockResolvedValue([]);

      await service.getMovements('sl-1', 10);
      expect(prisma.inventoryMovement.findMany).toHaveBeenCalledWith({
        where: { stockLevelId: 'sl-1' },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });
    });
  });
});
