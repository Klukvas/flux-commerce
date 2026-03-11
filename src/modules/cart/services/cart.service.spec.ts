import { CartService } from './cart.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { CouponsService } from '../../pricing/services/coupons.service';
import { VariantPricesService } from '../../pricing/services/variant-prices.service';
import { InventoryService } from '../../inventory/services/inventory.service';
import { CartCacheService } from './cart-cache.service';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error';

describe('CartService', () => {
  let service: CartService;
  let prisma: jest.Mocked<PrismaService>;
  let coupons: jest.Mocked<CouponsService>;
  let variantPrices: jest.Mocked<VariantPricesService>;
  let inventory: jest.Mocked<InventoryService>;
  let cartCache: jest.Mocked<CartCacheService>;

  const mockCart = {
    id: 'cart-1',
    token: 'token-abc',
    customerId: null,
    salesChannelId: null,
    currencyCode: 'USD',
    status: 'ACTIVE',
    metadata: null,
    expiresAt: new Date('2026-03-30'),
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [],
    coupons: [],
  };

  const mockVariant = {
    id: 'variant-1',
    productId: 'prod-1',
    sku: 'SKU-001',
    deletedAt: null,
  };

  const mockCartItem = {
    id: 'item-1',
    cartId: 'cart-1',
    variantId: 'variant-1',
    quantity: 2,
    createdAt: new Date(),
  };

  const mockCoupon = {
    id: 'coupon-1',
    code: 'SAVE10',
    discountId: 'disc-1',
    isActive: true,
    usageLimit: null,
    usageCount: 0,
    usageLimitPerCustomer: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      cart: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      cartItem: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      cartCoupon: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      productVariant: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn((fn) => fn(prisma)),
    } as unknown as jest.Mocked<PrismaService>;

    coupons = {
      validateCoupon: jest.fn(),
      findByCode: jest.fn(),
    } as unknown as jest.Mocked<CouponsService>;

    variantPrices = {
      resolvePrice: jest.fn(),
    } as unknown as jest.Mocked<VariantPricesService>;

    inventory = {
      checkAvailability: jest.fn(),
    } as unknown as jest.Mocked<InventoryService>;

    cartCache = {
      get: jest.fn(),
      set: jest.fn(),
      invalidate: jest.fn(),
    } as unknown as jest.Mocked<CartCacheService>;

    service = new CartService(prisma, coupons, variantPrices, inventory, cartCache);
  });

  describe('create', () => {
    it('should create a guest cart with expiration', async () => {
      (prisma.cart.create as jest.Mock).mockResolvedValue(mockCart);

      const result = await service.create({ currencyCode: 'USD' });
      expect(result).toEqual(mockCart);
      expect(prisma.cart.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            currencyCode: 'USD',
            status: 'ACTIVE',
            expiresAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should return existing active cart for authenticated customer', async () => {
      const customerCart = { ...mockCart, customerId: 'cust-1' };
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(customerCart);

      const result = await service.create({ currencyCode: 'USD' }, 'cust-1');
      expect(result).toEqual(customerCart);
      expect(prisma.cart.create).not.toHaveBeenCalled();
    });

    it('should create new cart for authenticated customer without existing cart', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(null);
      const newCart = { ...mockCart, customerId: 'cust-1', expiresAt: null };
      (prisma.cart.create as jest.Mock).mockResolvedValue(newCart);

      const result = await service.create({ currencyCode: 'USD' }, 'cust-1');
      expect(result).toEqual(newCart);
      expect(prisma.cart.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: 'cust-1',
            expiresAt: undefined,
          }),
        }),
      );
    });
  });

  describe('findByIdOrToken', () => {
    it('should return null when neither id nor token provided', async () => {
      const result = await service.findByIdOrToken(undefined, undefined);
      expect(result).toBeNull();
    });

    it('should return cached cart on cache hit by token', async () => {
      (cartCache.get as jest.Mock).mockResolvedValue(mockCart);

      const result = await service.findByIdOrToken(undefined, 'token-abc');
      expect(result).toEqual(mockCart);
      expect(prisma.cart.findFirst).not.toHaveBeenCalled();
    });

    it('should query database on cache miss and cache the result', async () => {
      (cartCache.get as jest.Mock).mockResolvedValue(null);
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);

      const result = await service.findByIdOrToken(undefined, 'token-abc');
      expect(result).toEqual(mockCart);
      expect(cartCache.set).toHaveBeenCalledWith('token-abc', mockCart);
    });

    it('should find cart by id', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);

      const result = await service.findByIdOrToken('cart-1');
      expect(result).toEqual(mockCart);
      expect(prisma.cart.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'cart-1', status: 'ACTIVE' }),
        }),
      );
    });

    it('should return null when cart not found in database', async () => {
      (cartCache.get as jest.Mock).mockResolvedValue(null);
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.findByIdOrToken(undefined, 'token-missing');
      expect(result).toBeNull();
      expect(cartCache.set).not.toHaveBeenCalled();
    });
  });

  describe('addItem', () => {
    it('should add new item to cart', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue(mockCartItem);
      const cartWithItem = { ...mockCart, items: [mockCartItem] };
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithItem);

      const result = await service.addItem('cart-1', 'variant-1', 2);
      expect(result).toEqual(cartWithItem);
      expect(prisma.cartItem.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            cartId: 'cart-1',
            variantId: 'variant-1',
            quantity: 2,
          }),
          update: expect.objectContaining({ quantity: 2 }),
        }),
      );
    });

    it('should sum quantity when item already exists in cart', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue({ ...mockCartItem, quantity: 5 });
      const cartWithItem = { ...mockCart, items: [{ ...mockCartItem, quantity: 5 }] };
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithItem);

      const result = await service.addItem('cart-1', 'variant-1', 3);
      expect(result).toEqual(cartWithItem);
      expect(prisma.cartItem.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ quantity: 5 }),
        }),
      );
    });

    it('should return null when variant does not exist', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.addItem('cart-1', 'variant-missing', 1);
      expect(result).toBeNull();
      expect(prisma.cartItem.upsert).not.toHaveBeenCalled();
    });

    it('should check inventory availability', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.addItem('cart-1', 'variant-1', 2);
      expect(inventory.checkAvailability).toHaveBeenCalledWith('variant-1', 2);
    });

    it('should check availability for combined quantity when item exists', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue({ ...mockCartItem, quantity: 5 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.addItem('cart-1', 'variant-1', 3);
      // Only one call with the combined quantity (existing 2 + new 3 = 5)
      expect(inventory.checkAvailability).toHaveBeenCalledTimes(1);
      expect(inventory.checkAvailability).toHaveBeenCalledWith('variant-1', 5);
    });

    it('should throw InsufficientStockError when stock is insufficient for addItem', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: false,
        currentStock: 1,
      });

      await expect(service.addItem('cart-1', 'variant-1', 5)).rejects.toThrow(
        InsufficientStockError,
      );
      expect(prisma.cartItem.upsert).not.toHaveBeenCalled();
    });

    it('should invalidate cache after adding item', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(mockCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.addItem('cart-1', 'variant-1', 1);
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('updateItem', () => {
    it('should update item quantity', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.update as jest.Mock).mockResolvedValue({ ...mockCartItem, quantity: 5 });
      const updatedCart = { ...mockCart, items: [{ ...mockCartItem, quantity: 5 }] };
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(updatedCart);

      const result = await service.updateItem('cart-1', 'variant-1', 5);
      expect(result).toEqual(updatedCart);
      expect(prisma.cartItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { quantity: 5 },
        }),
      );
    });

    it('should return null when item does not exist', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.updateItem('cart-1', 'variant-missing', 5);
      expect(result).toBeNull();
      expect(prisma.cartItem.update).not.toHaveBeenCalled();
    });

    it('should check inventory availability for new quantity', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.update as jest.Mock).mockResolvedValue({ ...mockCartItem, quantity: 8 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.updateItem('cart-1', 'variant-1', 8);
      expect(inventory.checkAvailability).toHaveBeenCalledWith('variant-1', 8);
    });

    it('should invalidate cache after update', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.update as jest.Mock).mockResolvedValue({ ...mockCartItem, quantity: 3 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.updateItem('cart-1', 'variant-1', 3);
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });

    it('should throw InsufficientStockError when stock is insufficient for updateItem', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: false,
        currentStock: 3,
      });

      await expect(service.updateItem('cart-1', 'variant-1', 10)).rejects.toThrow(
        InsufficientStockError,
      );
      expect(prisma.cartItem.update).not.toHaveBeenCalled();
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cartItem.delete as jest.Mock).mockResolvedValue(mockCartItem);
      const emptyCart = { ...mockCart, items: [] };
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(emptyCart);

      const result = await service.removeItem('cart-1', 'variant-1');
      expect(result).toEqual(emptyCart);
      expect(prisma.cartItem.delete).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { cartId_variantId: { cartId: 'cart-1', variantId: 'variant-1' } },
        }),
      );
    });

    it('should return null when item does not exist', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.removeItem('cart-1', 'variant-missing');
      expect(result).toBeNull();
      expect(prisma.cartItem.delete).not.toHaveBeenCalled();
    });

    it('should invalidate cache after removal', async () => {
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cartItem.delete as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.removeItem('cart-1', 'variant-1');
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('clear', () => {
    it('should delete all items from active cart', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (prisma.cartItem.deleteMany as jest.Mock).mockResolvedValue({ count: 3 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      const result = await service.clear('cart-1');
      expect(result).toBe(true);
      expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { cartId: 'cart-1' } }),
      );
    });

    it('should return false when cart not found', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.clear('cart-missing');
      expect(result).toBe(false);
      expect(prisma.cartItem.deleteMany).not.toHaveBeenCalled();
    });

    it('should invalidate cache after clearing', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (prisma.cartItem.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.clear('cart-1');
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('channel isolation', () => {
    it('should pass cart.salesChannelId to validateCoupon in applyCoupon', async () => {
      const channelCart = { ...mockCart, salesChannelId: 'ch-1' };
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(channelCart);
      (coupons.validateCoupon as jest.Mock).mockResolvedValue(mockCoupon);
      (coupons.findByCode as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.cartCoupon.upsert as jest.Mock).mockResolvedValue({});
      (prisma.cart.findUnique as jest.Mock)
        .mockResolvedValueOnce(channelCart)
        .mockResolvedValueOnce(channelCart)
        .mockResolvedValueOnce({ ...channelCart, coupons: [{ coupon: mockCoupon }] });

      await service.applyCoupon('cart-1', 'SAVE10');

      expect(coupons.validateCoupon).toHaveBeenCalledWith('SAVE10', 0, 'ch-1');
    });

    it('should validate variant is in cart channel when addItem called with channeled cart', async () => {
      const channelCart = { ...mockCart, salesChannelId: 'ch-1' };
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(channelCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(channelCart);

      await service.addItem('cart-1', 'variant-1', 1);

      expect(prisma.productVariant.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            product: { salesChannels: { some: { salesChannelId: 'ch-1' } } },
          }),
        }),
      );
    });

    it('should not add channel filter when cart has no salesChannelId', async () => {
      const noChannelCart = { ...mockCart, salesChannelId: null };
      (prisma.cart.findFirst as jest.Mock).mockResolvedValueOnce(noChannelCart);
      (prisma.productVariant.findFirst as jest.Mock).mockResolvedValue(mockVariant);
      (inventory.checkAvailability as jest.Mock).mockResolvedValue({
        available: true,
        currentStock: 10,
      });
      (prisma.cartItem.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.cartItem.upsert as jest.Mock).mockResolvedValue(mockCartItem);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(noChannelCart);

      await service.addItem('cart-1', 'variant-1', 1);

      const callArg = (prisma.productVariant.findFirst as jest.Mock).mock.calls[0][0];
      expect(callArg.where).not.toHaveProperty('product');
    });

    it('should pass channelId to resolvePrice in getCartTotals', async () => {
      const channelCartWithItems = {
        ...mockCart,
        salesChannelId: 'ch-1',
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 1000 }] },
          },
        ],
        coupons: [],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(channelCartWithItems);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 1000 });

      await service.getCartTotals('cart-1');

      expect(variantPrices.resolvePrice).toHaveBeenCalledWith(
        'variant-1',
        undefined,
        undefined,
        'ch-1',
      );
    });
  });

  describe('applyCoupon', () => {
    it('should apply coupon to active cart', async () => {
      // mockCart has empty items/coupons so getCartTotals returns subtotal = 0
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (coupons.validateCoupon as jest.Mock).mockResolvedValue(mockCoupon);
      (coupons.findByCode as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.cartCoupon.upsert as jest.Mock).mockResolvedValue({});
      const cartWithCoupon = { ...mockCart, coupons: [{ coupon: mockCoupon }] };
      // findUnique called three times:
      //   1. getCartTotals → loadCart
      //   2. invalidateCartCache (select: token)
      //   3. final loadCart
      (prisma.cart.findUnique as jest.Mock)
        .mockResolvedValueOnce(mockCart)
        .mockResolvedValueOnce(mockCart)
        .mockResolvedValueOnce(cartWithCoupon);

      const result = await service.applyCoupon('cart-1', 'SAVE10');
      expect(result).toEqual(cartWithCoupon);
      expect(coupons.validateCoupon).toHaveBeenCalledWith('SAVE10', 0, undefined);
      expect(prisma.cartCoupon.upsert).toHaveBeenCalled();
    });

    it('should return null when cart not found', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.applyCoupon('cart-missing', 'SAVE10');
      expect(result).toBeNull();
      expect(coupons.validateCoupon).not.toHaveBeenCalled();
    });

    it('should return null when coupon not found', async () => {
      // mockCart has empty items/coupons so getCartTotals returns subtotal = 0
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);
      (coupons.validateCoupon as jest.Mock).mockResolvedValue(undefined);
      (coupons.findByCode as jest.Mock).mockResolvedValue(null);

      const result = await service.applyCoupon('cart-1', 'INVALID');
      expect(result).toBeNull();
      expect(coupons.validateCoupon).toHaveBeenCalledWith('INVALID', 0, undefined);
    });

    it('should invalidate cache after applying coupon', async () => {
      // mockCart has empty items/coupons so getCartTotals returns subtotal = 0
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (coupons.validateCoupon as jest.Mock).mockResolvedValue(mockCoupon);
      (coupons.findByCode as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.cartCoupon.upsert as jest.Mock).mockResolvedValue({});
      // findUnique called three times:
      //   1. getCartTotals → loadCart
      //   2. invalidateCartCache (select: token)
      //   3. final loadCart
      (prisma.cart.findUnique as jest.Mock)
        .mockResolvedValueOnce(mockCart)
        .mockResolvedValueOnce(mockCart)
        .mockResolvedValueOnce(mockCart);

      await service.applyCoupon('cart-1', 'SAVE10');
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('removeCoupon', () => {
    it('should remove coupon from active cart', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (coupons.findByCode as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.cartCoupon.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
      const cartWithoutCoupon = { ...mockCart, coupons: [] };
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithoutCoupon);

      const result = await service.removeCoupon('cart-1', 'SAVE10');
      expect(result).toEqual(cartWithoutCoupon);
      expect(prisma.cartCoupon.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { cartId: 'cart-1', couponId: 'coupon-1' },
        }),
      );
    });

    it('should return null when cart not found', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.removeCoupon('cart-missing', 'SAVE10');
      expect(result).toBeNull();
    });

    it('should return null when coupon not found', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (coupons.findByCode as jest.Mock).mockResolvedValue(null);

      const result = await service.removeCoupon('cart-1', 'UNKNOWN');
      expect(result).toBeNull();
    });

    it('should invalidate cache after removing coupon', async () => {
      (prisma.cart.findFirst as jest.Mock).mockResolvedValue(mockCart);
      (coupons.findByCode as jest.Mock).mockResolvedValue(mockCoupon);
      (prisma.cartCoupon.deleteMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);

      await service.removeCoupon('cart-1', 'SAVE10');
      expect(cartCache.invalidate).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('mergeGuestCart', () => {
    const guestCart = {
      ...mockCart,
      id: 'guest-cart',
      token: 'guest-token',
      customerId: null,
      items: [
        { variantId: 'variant-1', quantity: 2 },
        { variantId: 'variant-2', quantity: 1 },
      ],
    };

    const customerCart = {
      ...mockCart,
      id: 'customer-cart',
      token: 'customer-token',
      customerId: 'cust-1',
      items: [{ variantId: 'variant-1', quantity: 3 }],
    };

    it('should assign guest cart to customer when no customer cart exists', async () => {
      const tx = {
        cart: {
          findFirst: jest.fn().mockResolvedValueOnce(guestCart).mockResolvedValueOnce(null),
          update: jest
            .fn()
            .mockResolvedValue({ ...guestCart, customerId: 'cust-1', expiresAt: null }),
        },
        cartItem: {
          findUnique: jest.fn(),
          update: jest.fn(),
          create: jest.fn(),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(tx));

      const result = await service.mergeGuestCart('guest-token', 'cust-1');
      expect(tx.cart.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'guest-cart' },
          data: expect.objectContaining({ customerId: 'cust-1', expiresAt: null }),
        }),
      );
      expect(cartCache.invalidate).toHaveBeenCalledWith('guest-token');
    });

    it('should merge items into customer cart when both carts exist', async () => {
      const tx = {
        cart: {
          findFirst: jest.fn().mockResolvedValueOnce(guestCart).mockResolvedValueOnce(customerCart),
          update: jest.fn().mockResolvedValue(customerCart),
          findUniqueOrThrow: jest.fn().mockResolvedValue(customerCart),
        },
        cartItem: {
          findUnique: jest
            .fn()
            .mockResolvedValueOnce({ variantId: 'variant-1', quantity: 3 })
            .mockResolvedValueOnce(null),
          update: jest.fn().mockResolvedValue({}),
          create: jest.fn().mockResolvedValue({}),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(tx));

      await service.mergeGuestCart('guest-token', 'cust-1');

      // Existing item should be updated with summed quantity
      expect(tx.cartItem.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { quantity: 5 },
        }),
      );

      // New item should be created
      expect(tx.cartItem.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            cartId: 'customer-cart',
            variantId: 'variant-2',
            quantity: 1,
          }),
        }),
      );

      // Guest cart should be marked as MERGED
      expect(tx.cart.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'guest-cart' },
          data: { status: 'MERGED' },
        }),
      );
    });

    it('should return null when guest cart not found', async () => {
      const tx = {
        cart: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(tx));

      const result = await service.mergeGuestCart('missing-token', 'cust-1');
      expect(result).toBeNull();
    });

    it('should invalidate both guest and customer cache on merge', async () => {
      const tx = {
        cart: {
          findFirst: jest.fn().mockResolvedValueOnce(guestCart).mockResolvedValueOnce(customerCart),
          update: jest.fn().mockResolvedValue(customerCart),
          findUniqueOrThrow: jest.fn().mockResolvedValue(customerCart),
        },
        cartItem: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({}),
        },
      };

      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(tx));

      await service.mergeGuestCart('guest-token', 'cust-1');
      expect(cartCache.invalidate).toHaveBeenCalledWith('guest-token');
      expect(cartCache.invalidate).toHaveBeenCalledWith('customer-token');
    });
  });

  describe('getCartTotals', () => {
    it('should return zero totals when cart not found', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.getCartTotals('cart-missing');
      expect(result).toEqual({
        subtotal: 0,
        discountTotal: 0,
        total: 0,
        itemCount: 0,
      });
    });

    it('should calculate subtotal and item count from items', async () => {
      const cartWithItems = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 2,
            variant: { prices: [{ amount: 1000 }] },
          },
          {
            variantId: 'variant-2',
            quantity: 3,
            variant: { prices: [{ amount: 500 }] },
          },
        ],
        coupons: [],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithItems);
      (variantPrices.resolvePrice as jest.Mock)
        .mockResolvedValueOnce({ amount: 1000 })
        .mockResolvedValueOnce({ amount: 500 });

      const result = await service.getCartTotals('cart-1');
      expect(result.subtotal).toBe(3500);
      expect(result.itemCount).toBe(5);
      expect(result.total).toBe(3500);
    });

    it('should apply percentage discount', async () => {
      const cartWithCoupon = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 10000 }] },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'PERCENTAGE',
                value: 1000, // 10% (in basis points)
                maximumDiscountAmount: null,
              },
            },
          },
        ],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithCoupon);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 10000 });

      const result = await service.getCartTotals('cart-1');
      expect(result.subtotal).toBe(10000);
      expect(result.discountTotal).toBe(1000);
      expect(result.total).toBe(9000);
    });

    it('should apply fixed amount discount', async () => {
      const cartWithCoupon = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 5000 }] },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'FIXED_AMOUNT',
                value: 1500,
                maximumDiscountAmount: null,
              },
            },
          },
        ],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithCoupon);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 5000 });

      const result = await service.getCartTotals('cart-1');
      expect(result.subtotal).toBe(5000);
      expect(result.discountTotal).toBe(1500);
      expect(result.total).toBe(3500);
    });

    it('should cap discount at maximumDiscountAmount', async () => {
      const cartWithCappedDiscount = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 100000 }] },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'PERCENTAGE',
                value: 5000, // 50%
                maximumDiscountAmount: 10000,
              },
            },
          },
        ],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithCappedDiscount);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 100000 });

      const result = await service.getCartTotals('cart-1');
      expect(result.discountTotal).toBe(10000);
      expect(result.total).toBe(90000);
    });

    it('should handle FREE_SHIPPING discount type with zero discount', async () => {
      const cartWithFreeShipping = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 3000 }] },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'FREE_SHIPPING',
                value: 0,
                maximumDiscountAmount: null,
              },
            },
          },
        ],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithFreeShipping);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 3000 });

      const result = await service.getCartTotals('cart-1');
      expect(result.discountTotal).toBe(0);
      expect(result.total).toBe(3000);
    });

    it('should never return negative total', async () => {
      const cartWithHugeDiscount = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 1,
            variant: { prices: [{ amount: 1000 }] },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'FIXED_AMOUNT',
                value: 5000,
                maximumDiscountAmount: null,
              },
            },
          },
        ],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithHugeDiscount);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 1000 });

      const result = await service.getCartTotals('cart-1');
      expect(result.total).toBe(0);
    });

    it('should default to zero price when variant has no price', async () => {
      const cartWithNoPriceItem = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 2,
            variant: { prices: [] },
          },
        ],
        coupons: [],
      };

      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(cartWithNoPriceItem);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue(null);

      const result = await service.getCartTotals('cart-1');
      expect(result.subtotal).toBe(0);
      expect(result.itemCount).toBe(2);
      expect(result.total).toBe(0);
    });
  });
});
