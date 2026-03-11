import { CheckoutService } from './checkout.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { CheckoutError } from '../../../common/errors/checkout.error';
import { InventoryService } from '../../inventory/services/inventory.service';
import { VariantPricesService } from '../../pricing/services/variant-prices.service';
import { TaxService } from '../../pricing/services/tax.service';
import { CouponsService } from '../../pricing/services/coupons.service';
import { ShippingRatesService } from '../../shipping/services/shipping-rates.service';
import { PaymentsService } from '../../payments/services/payments.service';
import { OrdersService } from '../../orders/services/orders.service';

describe('CheckoutService', () => {
  let service: CheckoutService;
  let prisma: jest.Mocked<PrismaService>;
  let inventory: jest.Mocked<InventoryService>;
  let variantPrices: jest.Mocked<VariantPricesService>;
  let taxService: jest.Mocked<TaxService>;
  let coupons: jest.Mocked<CouponsService>;
  let shippingRates: jest.Mocked<ShippingRatesService>;
  let payments: jest.Mocked<PaymentsService>;
  let orders: jest.Mocked<OrdersService>;

  const futureDate = new Date(Date.now() + 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 60 * 60 * 1000);

  const mockCart = {
    id: 'cart-1',
    token: 'token-abc',
    customerId: null,
    salesChannelId: null as string | null,
    currencyCode: 'USD',
    status: 'ACTIVE',
    metadata: null,
    expiresAt: new Date('2026-03-30'),
    createdAt: new Date(),
    updatedAt: new Date(),
    items: [
      {
        id: 'item-1',
        cartId: 'cart-1',
        variantId: 'variant-1',
        quantity: 2,
        createdAt: new Date(),
        variant: {
          sku: 'SKU-001',
          name: 'Red / M',
          prices: [{ amount: 2500 }],
          product: { name: 'T-Shirt' },
        },
      },
    ],
    coupons: [],
  };

  const mockCheckout = {
    id: 'checkout-1',
    cartId: 'cart-1',
    customerId: null,
    salesChannelId: null as string | null,
    email: null,
    currencyCode: 'USD',
    status: 'PENDING',
    subtotal: 0,
    shippingTotal: 0,
    taxTotal: 0,
    discountTotal: 0,
    grandTotal: 0,
    shippingAddressId: null,
    billingAddressId: null,
    shippingMethodId: null,
    expiresAt: futureDate,
    createdAt: new Date(),
    updatedAt: new Date(),
    steps: [
      {
        id: 'step-1',
        checkoutId: 'checkout-1',
        step: 'EMAIL',
        status: 'PENDING',
        completedAt: null,
      },
      {
        id: 'step-2',
        checkoutId: 'checkout-1',
        step: 'SHIPPING_ADDRESS',
        status: 'PENDING',
        completedAt: null,
      },
      {
        id: 'step-3',
        checkoutId: 'checkout-1',
        step: 'SHIPPING_METHOD',
        status: 'PENDING',
        completedAt: null,
      },
      {
        id: 'step-4',
        checkoutId: 'checkout-1',
        step: 'PAYMENT',
        status: 'PENDING',
        completedAt: null,
      },
      {
        id: 'step-5',
        checkoutId: 'checkout-1',
        step: 'REVIEW',
        status: 'PENDING',
        completedAt: null,
      },
    ],
    shippingAddress: null,
    billingAddress: null,
    shippingMethod: null,
    cart: mockCart,
  };

  const mockAddress = {
    firstName: 'John',
    lastName: 'Doe',
    line1: '123 Main St',
    city: 'Springfield',
    postalCode: '62701',
    countryCode: 'US',
    state: 'IL',
  };

  const mockAddressSnapshot = {
    id: 'addr-snap-1',
    ...mockAddress,
    company: null,
    line2: null,
    phone: null,
    createdAt: new Date(),
  };

  let mockTx: Record<string, Record<string, jest.Mock>>;

  beforeEach(() => {
    mockTx = {
      checkout: {
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      addressSnapshot: {
        create: jest.fn(),
      },
      checkoutStepState: {
        update: jest.fn(),
      },
    };

    prisma = {
      cart: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      checkout: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      addressSnapshot: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
      },
      checkoutStepState: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      shippingMethod: {
        findUnique: jest.fn(),
      },
      taxCategory: {
        findFirst: jest.fn(),
      },
      warehouse: {
        findFirst: jest.fn(),
      },
      inventoryReservation: {
        create: jest.fn(),
      },
      order: {},
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
    } as unknown as jest.Mocked<PrismaService>;

    inventory = {
      reserveStock: jest.fn(),
    } as unknown as jest.Mocked<InventoryService>;

    variantPrices = {
      resolvePrice: jest.fn(),
    } as unknown as jest.Mocked<VariantPricesService>;

    taxService = {
      calculateTax: jest.fn(),
    } as unknown as jest.Mocked<TaxService>;

    coupons = {
      incrementUsage: jest.fn(),
    } as unknown as jest.Mocked<CouponsService>;

    shippingRates = {
      getAvailableRates: jest.fn(),
    } as unknown as jest.Mocked<ShippingRatesService>;

    payments = {
      createIntent: jest.fn(),
    } as unknown as jest.Mocked<PaymentsService>;

    orders = {
      createFromCheckout: jest.fn(),
    } as unknown as jest.Mocked<OrdersService>;

    service = new CheckoutService(
      prisma,
      inventory,
      variantPrices,
      taxService,
      coupons,
      shippingRates,
      payments,
      orders,
    );
  });

  describe('create', () => {
    it('should create a checkout with steps for an active cart with items', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);
      (prisma.checkout.create as jest.Mock).mockResolvedValue(mockCheckout);

      const result = await service.create('cart-1');

      expect(result).toEqual(mockCheckout);
      expect(prisma.cart.findUnique).toHaveBeenCalledWith({
        where: { id: 'cart-1' },
        include: { items: true },
      });
      expect(prisma.checkout.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            cartId: 'cart-1',
            currencyCode: 'USD',
            expiresAt: expect.any(Date),
            steps: {
              create: [
                { step: 'EMAIL', status: 'PENDING' },
                { step: 'SHIPPING_ADDRESS', status: 'PENDING' },
                { step: 'SHIPPING_METHOD', status: 'PENDING' },
                { step: 'PAYMENT', status: 'PENDING' },
                { step: 'REVIEW', status: 'PENDING' },
              ],
            },
          }),
        }),
      );
    });

    it('should pass customerId when provided', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(mockCart);
      (prisma.checkout.create as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        customerId: 'cust-1',
      });

      await service.create('cart-1', 'cust-1');

      expect(prisma.checkout.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: 'cust-1',
          }),
        }),
      );
    });

    it('should throw CheckoutError when cart is not found', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.create('cart-missing')).rejects.toThrow(CheckoutError);
      await expect(service.create('cart-missing')).rejects.toThrow('Cart not found or not active');
    });

    it('should throw CheckoutError when cart is not ACTIVE', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue({
        ...mockCart,
        status: 'CONVERTED',
      });

      await expect(service.create('cart-1')).rejects.toThrow(CheckoutError);
    });

    it('should throw CheckoutError when cart has no items', async () => {
      (prisma.cart.findUnique as jest.Mock).mockResolvedValue({
        ...mockCart,
        items: [],
      });

      await expect(service.create('cart-1')).rejects.toThrow(CheckoutError);
      await expect(service.create('cart-1')).rejects.toThrow('Cart is empty');
    });
  });

  describe('setEmail', () => {
    it('should update email and complete EMAIL step', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(mockCheckout);
      mockTx.checkout.update.mockResolvedValue({
        ...mockCheckout,
        email: 'john@example.com',
      });
      mockTx.checkoutStepState.update.mockResolvedValue({});
      const updatedCheckout = { ...mockCheckout, email: 'john@example.com' };
      mockTx.checkout.findUniqueOrThrow.mockResolvedValue(updatedCheckout);

      const result = await service.setEmail('checkout-1', 'john@example.com');

      expect(result).toEqual(updatedCheckout);
      expect(mockTx.checkout.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'checkout-1' },
          data: expect.objectContaining({
            email: 'john@example.com',
            expiresAt: expect.any(Date),
          }),
        }),
      );
      expect(mockTx.checkoutStepState.update).toHaveBeenCalledWith({
        where: { checkoutId_step: { checkoutId: 'checkout-1', step: 'EMAIL' } },
        data: { status: 'COMPLETED', completedAt: expect.any(Date) },
      });
    });

    it('should throw CheckoutError when checkout is expired', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        expiresAt: pastDate,
      });
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await expect(service.setEmail('checkout-1', 'john@example.com')).rejects.toThrow(
        CheckoutError,
      );
    });

    it('should throw CheckoutError when checkout is COMPLETED', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        status: 'COMPLETED',
      });

      await expect(service.setEmail('checkout-1', 'john@example.com')).rejects.toThrow(
        CheckoutError,
      );
    });
  });

  describe('setShippingAddress', () => {
    it('should create address snapshot, link to checkout, and complete SHIPPING_ADDRESS step', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(mockCheckout);
      mockTx.addressSnapshot.create.mockResolvedValue(mockAddressSnapshot);
      mockTx.checkout.update.mockResolvedValue({
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
        status: 'ADDRESS_SET',
      });
      mockTx.checkoutStepState.update.mockResolvedValue({});
      const updatedCheckout = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
        status: 'ADDRESS_SET',
        shippingAddress: mockAddressSnapshot,
      };
      mockTx.checkout.findUniqueOrThrow.mockResolvedValue(updatedCheckout);

      const result = await service.setShippingAddress('checkout-1', mockAddress);

      expect(result).toEqual(updatedCheckout);
      expect(mockTx.addressSnapshot.create).toHaveBeenCalledWith({ data: mockAddress });
      expect(mockTx.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: {
          shippingAddressId: 'addr-snap-1',
          status: 'ADDRESS_SET',
          expiresAt: expect.any(Date),
        },
      });
      expect(mockTx.checkoutStepState.update).toHaveBeenCalledWith({
        where: {
          checkoutId_step: { checkoutId: 'checkout-1', step: 'SHIPPING_ADDRESS' },
        },
        data: { status: 'COMPLETED', completedAt: expect.any(Date) },
      });
    });

    it('should throw CheckoutError when checkout has expired by time', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        expiresAt: pastDate,
      });
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await expect(service.setShippingAddress('checkout-1', mockAddress)).rejects.toThrow(
        CheckoutError,
      );
    });
  });

  describe('setBillingAddress', () => {
    it('should create a new address snapshot when sameAsShipping is false', async () => {
      const checkoutWithShipping = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
      };
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(checkoutWithShipping);
      const billingSnapshot = { ...mockAddressSnapshot, id: 'addr-snap-2' };
      (prisma.addressSnapshot.create as jest.Mock).mockResolvedValue(billingSnapshot);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({
        ...checkoutWithShipping,
        billingAddressId: 'addr-snap-2',
      });
      const updatedCheckout = {
        ...checkoutWithShipping,
        billingAddressId: 'addr-snap-2',
      };
      (prisma.checkout.findUniqueOrThrow as jest.Mock).mockResolvedValue(updatedCheckout);

      const result = await service.setBillingAddress('checkout-1', mockAddress, false);

      expect(result).toEqual(updatedCheckout);
      expect(prisma.addressSnapshot.create).toHaveBeenCalledWith({ data: mockAddress });
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: { billingAddressId: 'addr-snap-2', expiresAt: expect.any(Date) },
      });
    });

    it('should reuse shipping address when sameAsShipping is true', async () => {
      const checkoutWithShipping = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
      };
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(checkoutWithShipping);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({
        ...checkoutWithShipping,
        billingAddressId: 'addr-snap-1',
      });
      const updatedCheckout = {
        ...checkoutWithShipping,
        billingAddressId: 'addr-snap-1',
      };
      (prisma.checkout.findUniqueOrThrow as jest.Mock).mockResolvedValue(updatedCheckout);

      const result = await service.setBillingAddress('checkout-1', mockAddress, true);

      expect(result).toEqual(updatedCheckout);
      expect(prisma.addressSnapshot.create).not.toHaveBeenCalled();
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: { billingAddressId: 'addr-snap-1', expiresAt: expect.any(Date) },
      });
    });
  });

  describe('selectShippingMethod', () => {
    it('should set shipping method when available for address zone', async () => {
      const checkoutWithAddress = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
        subtotal: 5000,
      };
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(checkoutWithAddress);
      (prisma.addressSnapshot.findUnique as jest.Mock).mockResolvedValue(mockAddressSnapshot);
      (shippingRates.getAvailableRates as jest.Mock).mockResolvedValue([
        { shippingMethodId: 'method-1', price: 500, name: 'Standard' },
        { shippingMethodId: 'method-2', price: 1200, name: 'Express' },
      ]);
      mockTx.checkout.update.mockResolvedValue({
        ...checkoutWithAddress,
        shippingMethodId: 'method-1',
        shippingTotal: 500,
        status: 'SHIPPING_SELECTED',
      });
      mockTx.checkoutStepState.update.mockResolvedValue({});
      const updatedCheckout = {
        ...checkoutWithAddress,
        shippingMethodId: 'method-1',
        shippingTotal: 500,
        status: 'SHIPPING_SELECTED',
      };
      mockTx.checkout.findUniqueOrThrow.mockResolvedValue(updatedCheckout);

      const result = await service.selectShippingMethod('checkout-1', 'method-1');

      expect(result).toEqual(updatedCheckout);
      expect(shippingRates.getAvailableRates).toHaveBeenCalledWith(
        'US',
        'IL',
        5000,
        'USD',
        undefined,
      );
      expect(mockTx.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: {
          shippingMethodId: 'method-1',
          shippingTotal: 500,
          status: 'SHIPPING_SELECTED',
          expiresAt: expect.any(Date),
        },
      });
      expect(mockTx.checkoutStepState.update).toHaveBeenCalledWith({
        where: { checkoutId_step: { checkoutId: 'checkout-1', step: 'SHIPPING_METHOD' } },
        data: { status: 'COMPLETED', completedAt: expect.any(Date) },
      });
    });

    it('should throw CheckoutError when shipping address is not set', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(mockCheckout);

      await expect(service.selectShippingMethod('checkout-1', 'method-1')).rejects.toThrow(
        CheckoutError,
      );
      await expect(service.selectShippingMethod('checkout-1', 'method-1')).rejects.toThrow(
        'Shipping address required before selecting method',
      );
    });

    it('should throw CheckoutError when selected method is not available for address', async () => {
      const checkoutWithAddress = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
        subtotal: 5000,
      };
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(checkoutWithAddress);
      (prisma.addressSnapshot.findUnique as jest.Mock).mockResolvedValue(mockAddressSnapshot);
      (shippingRates.getAvailableRates as jest.Mock).mockResolvedValue([
        { shippingMethodId: 'method-1', price: 500, name: 'Standard' },
      ]);

      await expect(
        service.selectShippingMethod('checkout-1', 'method-not-available'),
      ).rejects.toThrow(CheckoutError);
      await expect(
        service.selectShippingMethod('checkout-1', 'method-not-available'),
      ).rejects.toThrow('Selected shipping method not available for this address');
    });
  });

  describe('finalizeTotals', () => {
    const completedSteps = [
      { checkoutId: 'checkout-1', step: 'EMAIL', status: 'COMPLETED' },
      { checkoutId: 'checkout-1', step: 'SHIPPING_ADDRESS', status: 'COMPLETED' },
      { checkoutId: 'checkout-1', step: 'SHIPPING_METHOD', status: 'COMPLETED' },
    ];

    it('should calculate subtotal, discount, tax, grand total and reserve inventory', async () => {
      const cartWithCoupon = {
        ...mockCart,
        items: [
          {
            variantId: 'variant-1',
            quantity: 2,
            variant: {
              sku: 'SKU-001',
              name: 'Red / M',
              product: { name: 'T-Shirt' },
            },
          },
        ],
        coupons: [
          {
            coupon: {
              discount: {
                type: 'PERCENTAGE',
                value: 1000, // 10% in basis points
                maximumDiscountAmount: null,
              },
            },
          },
        ],
      };
      const checkoutForTotals = {
        ...mockCheckout,
        shippingAddressId: 'addr-snap-1',
        shippingTotal: 500,
        cart: cartWithCoupon,
      };

      // findActiveCheckout call (plain findUnique without CHECKOUT_INCLUDE)
      (prisma.checkout.findUnique as jest.Mock)
        .mockResolvedValueOnce(checkoutForTotals) // findActiveCheckout
        .mockResolvedValueOnce(checkoutForTotals); // findUnique with CHECKOUT_INCLUDE
      (prisma.checkoutStepState.findMany as jest.Mock).mockResolvedValue(completedSteps);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (prisma.taxCategory.findFirst as jest.Mock).mockResolvedValue({
        id: 'tax-cat-1',
        isDefault: true,
      });
      (prisma.addressSnapshot.findUnique as jest.Mock).mockResolvedValue(mockAddressSnapshot);
      (taxService.calculateTax as jest.Mock).mockResolvedValue({ taxAmount: 405 });
      (prisma.warehouse.findFirst as jest.Mock).mockResolvedValue({
        id: 'warehouse-1',
        isActive: true,
        priority: 1,
      });
      (inventory.reserveStock as jest.Mock).mockResolvedValue({ id: 'res-1' });
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      // subtotal = 2500 * 2 = 5000
      // discount = floor(5000 * 1000 / 10000) = 500
      // tax on (5000 - 500) = 4500 => 405
      // grandTotal = 5000 - 500 + 405 + 500 = 5405
      const finalizedCheckout = {
        ...checkoutForTotals,
        subtotal: 5000,
        discountTotal: 500,
        taxTotal: 405,
        grandTotal: 5405,
        status: 'TOTALS_FINALIZED',
      };
      (prisma.checkout.findUniqueOrThrow as jest.Mock).mockResolvedValue(finalizedCheckout);

      const result = await service.finalizeTotals('checkout-1');

      expect(result).toEqual(finalizedCheckout);
      expect(prisma.checkoutStepState.findMany).toHaveBeenCalledWith({
        where: {
          checkoutId: 'checkout-1',
          step: { in: ['EMAIL', 'SHIPPING_ADDRESS', 'SHIPPING_METHOD'] },
        },
      });
      expect(variantPrices.resolvePrice).toHaveBeenCalledWith(
        'variant-1',
        undefined,
        undefined,
        undefined,
      );
      expect(taxService.calculateTax).toHaveBeenCalledWith('tax-cat-1', 'US', 'IL', 4500);
      expect(inventory.reserveStock).toHaveBeenCalledWith(
        'variant-1',
        'warehouse-1',
        2,
        expect.any(Date),
        'checkout-1',
      );
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: {
          subtotal: 5000,
          discountTotal: 500,
          taxTotal: 405,
          grandTotal: 5405,
          status: 'TOTALS_FINALIZED',
          expiresAt: expect.any(Date),
        },
      });
    });

    it('should throw CheckoutError when checkout is not found', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.finalizeTotals('checkout-missing')).rejects.toThrow(CheckoutError);
      await expect(service.finalizeTotals('checkout-missing')).rejects.toThrow(
        'Checkout not found',
      );
    });

    it('should throw CheckoutError when required steps are not complete', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(mockCheckout);
      (prisma.checkoutStepState.findMany as jest.Mock).mockResolvedValue([
        { checkoutId: 'checkout-1', step: 'EMAIL', status: 'COMPLETED' },
        { checkoutId: 'checkout-1', step: 'SHIPPING_ADDRESS', status: 'PENDING' },
        { checkoutId: 'checkout-1', step: 'SHIPPING_METHOD', status: 'PENDING' },
      ]);

      await expect(service.finalizeTotals('checkout-1')).rejects.toThrow(CheckoutError);
      await expect(service.finalizeTotals('checkout-1')).rejects.toThrow(
        'Required steps not complete: SHIPPING_ADDRESS, SHIPPING_METHOD',
      );
    });

    it('should pass salesChannelId to resolvePrice in finalizeTotals', async () => {
      const channelCart = {
        ...mockCart,
        salesChannelId: 'ch-1',
        items: [
          {
            id: 'item-1',
            cartId: 'cart-1',
            variantId: 'variant-1',
            quantity: 1,
            createdAt: new Date(),
            variant: {
              sku: 'SKU-001',
              name: 'Red / M',
              prices: [{ amount: 2500 }],
              product: { name: 'T-Shirt' },
            },
          },
        ],
        coupons: [],
      };
      const channelCheckout = {
        ...mockCheckout,
        salesChannelId: 'ch-1',
        shippingAddressId: null,
        shippingTotal: 0,
        cart: channelCart,
      };

      (prisma.checkout.findUnique as jest.Mock)
        .mockResolvedValueOnce(channelCheckout)
        .mockResolvedValueOnce(channelCheckout);
      (prisma.checkoutStepState.findMany as jest.Mock).mockResolvedValue([
        { checkoutId: 'checkout-1', step: 'EMAIL', status: 'COMPLETED' },
        { checkoutId: 'checkout-1', step: 'SHIPPING_ADDRESS', status: 'COMPLETED' },
        { checkoutId: 'checkout-1', step: 'SHIPPING_METHOD', status: 'COMPLETED' },
      ]);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (prisma.taxCategory.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.warehouse.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});
      (prisma.checkout.findUniqueOrThrow as jest.Mock).mockResolvedValue({
        ...channelCheckout,
        subtotal: 2500,
        status: 'TOTALS_FINALIZED',
      });

      await service.finalizeTotals('checkout-1');

      expect(variantPrices.resolvePrice).toHaveBeenCalledWith(
        'variant-1',
        undefined,
        undefined,
        'ch-1',
      );
    });

    it('should handle no tax category and no warehouse gracefully', async () => {
      const checkoutNoShipping = {
        ...mockCheckout,
        shippingAddressId: null,
        shippingTotal: 0,
        cart: {
          ...mockCart,
          coupons: [],
        },
      };

      (prisma.checkout.findUnique as jest.Mock)
        .mockResolvedValueOnce(checkoutNoShipping) // findActiveCheckout
        .mockResolvedValueOnce(checkoutNoShipping); // findUnique with CHECKOUT_INCLUDE
      (prisma.checkoutStepState.findMany as jest.Mock).mockResolvedValue(completedSteps);
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (prisma.taxCategory.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.warehouse.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});
      const finalizedCheckout = {
        ...checkoutNoShipping,
        subtotal: 5000,
        discountTotal: 0,
        taxTotal: 0,
        grandTotal: 5000,
        status: 'TOTALS_FINALIZED',
      };
      (prisma.checkout.findUniqueOrThrow as jest.Mock).mockResolvedValue(finalizedCheckout);

      const result = await service.finalizeTotals('checkout-1');

      expect(result).toEqual(finalizedCheckout);
      expect(taxService.calculateTax).not.toHaveBeenCalled();
      expect(inventory.reserveStock).not.toHaveBeenCalled();
    });
  });

  describe('finalizeCheckout', () => {
    const readyCheckout = {
      ...mockCheckout,
      status: 'TOTALS_FINALIZED',
      email: 'john@example.com',
      shippingAddressId: 'addr-snap-1',
      billingAddressId: 'addr-snap-2',
      shippingMethodId: 'method-1',
      subtotal: 5000,
      shippingTotal: 500,
      taxTotal: 405,
      discountTotal: 500,
      grandTotal: 5405,
      cart: {
        ...mockCart,
        coupons: [
          {
            coupon: { id: 'coupon-1', code: 'SAVE10' },
          },
        ],
      },
    };

    const mockOrder = {
      id: 'order-1',
      number: 'ORD-0001',
      status: 'PLACED',
    };

    const mockPaymentIntent = {
      id: 'intent-1',
      orderId: 'order-1',
      clientSecret: 'secret-abc',
    };

    it('should create order, payment intent, increment coupons, and mark cart/checkout complete', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(readyCheckout);
      (prisma.addressSnapshot.findUniqueOrThrow as jest.Mock)
        .mockResolvedValueOnce(mockAddressSnapshot)
        .mockResolvedValueOnce({ ...mockAddressSnapshot, id: 'addr-snap-2' });
      (prisma.shippingMethod.findUnique as jest.Mock).mockResolvedValue({
        id: 'method-1',
        name: 'Standard Shipping',
      });
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (orders.createFromCheckout as jest.Mock).mockResolvedValue(mockOrder);
      (payments.createIntent as jest.Mock).mockResolvedValue(mockPaymentIntent);
      (coupons.incrementUsage as jest.Mock).mockResolvedValue({});
      (prisma.cart.update as jest.Mock).mockResolvedValue({});
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});
      (prisma.checkoutStepState.update as jest.Mock).mockResolvedValue({});

      const result = await service.finalizeCheckout('checkout-1');

      expect(result).toEqual({ order: mockOrder, paymentIntent: mockPaymentIntent });

      expect(prisma.checkout.updateMany).toHaveBeenCalledWith({
        where: { id: 'checkout-1', status: 'TOTALS_FINALIZED' },
        data: { status: 'PAYMENT_INITIATED' },
      });

      expect(orders.createFromCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'john@example.com',
          subtotal: 5000,
          shippingTotal: 500,
          taxTotal: 405,
          discountTotal: 500,
          grandTotal: 5405,
          currencyCode: 'USD',
          shippingMethodName: 'Standard Shipping',
        }),
      );

      expect(payments.createIntent).toHaveBeenCalledWith('order-1', 5405, 'USD');
      expect(coupons.incrementUsage).toHaveBeenCalledWith('coupon-1');
      expect(prisma.cart.update).toHaveBeenCalledWith({
        where: { id: 'cart-1' },
        data: { status: 'CONVERTED' },
      });
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: { status: 'COMPLETED' },
      });
    });

    it('should throw CheckoutError when checkout is not ready or already being processed', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 0 });

      await expect(service.finalizeCheckout('checkout-1')).rejects.toThrow(CheckoutError);
      await expect(service.finalizeCheckout('checkout-1')).rejects.toThrow(
        'Checkout not ready or already being processed',
      );
    });

    it('should throw CheckoutError when checkout is not found after claim', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.finalizeCheckout('checkout-missing')).rejects.toThrow(CheckoutError);
      await expect(service.finalizeCheckout('checkout-missing')).rejects.toThrow(
        'Checkout not found',
      );
    });

    it('should throw CheckoutError when required fields are missing', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...readyCheckout,
        email: null,
      });

      await expect(service.finalizeCheckout('checkout-1')).rejects.toThrow(CheckoutError);
      await expect(service.finalizeCheckout('checkout-1')).rejects.toThrow(
        'Checkout missing required fields',
      );
    });

    it('should use default shipping method name when no shipping method found', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...readyCheckout,
        shippingMethodId: null,
      });
      (prisma.addressSnapshot.findUniqueOrThrow as jest.Mock)
        .mockResolvedValueOnce(mockAddressSnapshot)
        .mockResolvedValueOnce({ ...mockAddressSnapshot, id: 'addr-snap-2' });
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (orders.createFromCheckout as jest.Mock).mockResolvedValue(mockOrder);
      (payments.createIntent as jest.Mock).mockResolvedValue(mockPaymentIntent);
      (coupons.incrementUsage as jest.Mock).mockResolvedValue({});
      (prisma.cart.update as jest.Mock).mockResolvedValue({});
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});
      (prisma.checkoutStepState.update as jest.Mock).mockResolvedValue({});

      await service.finalizeCheckout('checkout-1');

      expect(orders.createFromCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          shippingMethodName: 'Standard',
        }),
      );
    });

    it('should reuse shipping address as billing when both ids match', async () => {
      const sameAddressCheckout = {
        ...readyCheckout,
        billingAddressId: 'addr-snap-1',
      };
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(sameAddressCheckout);
      (prisma.addressSnapshot.findUniqueOrThrow as jest.Mock).mockResolvedValue(
        mockAddressSnapshot,
      );
      (prisma.shippingMethod.findUnique as jest.Mock).mockResolvedValue({
        id: 'method-1',
        name: 'Standard',
      });
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (orders.createFromCheckout as jest.Mock).mockResolvedValue(mockOrder);
      (payments.createIntent as jest.Mock).mockResolvedValue(mockPaymentIntent);
      (coupons.incrementUsage as jest.Mock).mockResolvedValue({});
      (prisma.cart.update as jest.Mock).mockResolvedValue({});
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});
      (prisma.checkoutStepState.update as jest.Mock).mockResolvedValue({});

      await service.finalizeCheckout('checkout-1');

      // Should only call findUniqueOrThrow once (reuses shipping address for billing)
      expect(prisma.addressSnapshot.findUniqueOrThrow).toHaveBeenCalledTimes(1);
    });

    it('should rollback order and reset checkout status on payment failure', async () => {
      (prisma.checkout.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(readyCheckout);
      (prisma.addressSnapshot.findUniqueOrThrow as jest.Mock)
        .mockResolvedValueOnce(mockAddressSnapshot)
        .mockResolvedValueOnce({ ...mockAddressSnapshot, id: 'addr-snap-2' });
      (prisma.shippingMethod.findUnique as jest.Mock).mockResolvedValue({
        id: 'method-1',
        name: 'Standard Shipping',
      });
      (variantPrices.resolvePrice as jest.Mock).mockResolvedValue({ amount: 2500 });
      (orders.createFromCheckout as jest.Mock).mockResolvedValue(mockOrder);
      (orders as any).cancel = jest.fn().mockResolvedValue({});
      (payments.createIntent as jest.Mock).mockRejectedValue(new Error('Payment gateway error'));
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await expect(service.finalizeCheckout('checkout-1')).rejects.toThrow('Payment gateway error');

      expect((orders as any).cancel).toHaveBeenCalledWith(
        'order-1',
        'Payment intent creation failed',
      );
      expect(prisma.checkout.update).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        data: { status: 'TOTALS_FINALIZED' },
      });
    });
  });

  describe('findById', () => {
    it('should return checkout with full include when found', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(mockCheckout);

      const result = await service.findById('checkout-1');

      expect(result).toEqual(mockCheckout);
      expect(prisma.checkout.findUnique).toHaveBeenCalledWith({
        where: { id: 'checkout-1' },
        include: expect.objectContaining({
          shippingAddress: true,
          billingAddress: true,
          shippingMethod: true,
          steps: expect.any(Object),
          cart: expect.any(Object),
        }),
      });
    });

    it('should return null when checkout is not found', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('checkout-missing');

      expect(result).toBeNull();
    });
  });

  describe('findActiveCheckout (via setEmail)', () => {
    it('should throw CheckoutError when checkout is not found', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.setEmail('checkout-missing', 'a@b.com')).rejects.toThrow(CheckoutError);
      await expect(service.setEmail('checkout-missing', 'a@b.com')).rejects.toThrow(
        'Checkout not found',
      );
    });

    it('should throw CheckoutError when checkout status is EXPIRED', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        status: 'EXPIRED',
      });

      await expect(service.setEmail('checkout-1', 'a@b.com')).rejects.toThrow(CheckoutError);
      await expect(service.setEmail('checkout-1', 'a@b.com')).rejects.toThrow(
        'Checkout is expired',
      );
    });

    it('should update status to EXPIRED and throw when checkout has expired by time', async () => {
      (prisma.checkout.findUnique as jest.Mock).mockResolvedValue({
        ...mockCheckout,
        expiresAt: pastDate,
      });
      (prisma.checkout.update as jest.Mock).mockResolvedValue({});

      await expect(service.setEmail('checkout-1', 'a@b.com')).rejects.toThrow(CheckoutError);
      await expect(service.setEmail('checkout-1', 'a@b.com')).rejects.toThrow(
        'Checkout has expired',
      );
    });
  });
});
