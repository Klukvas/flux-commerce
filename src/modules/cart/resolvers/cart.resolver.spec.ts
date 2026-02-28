import { CartResolver, CartItemResolver } from './cart.resolver';
import { CartService } from '../services/cart.service';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error';
import { CouponError } from '../../../common/errors/coupon.error';

describe('CartResolver', () => {
  let resolver: CartResolver;
  let cartService: jest.Mocked<CartService>;

  const mockCart = {
    id: 'cart-1',
    token: 'cart-token-abc',
    currencyCode: 'USD',
    items: [],
    couponCodes: [],
    metadata: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  const mockTotals = {
    subtotal: 5000,
    discountTotal: 500,
    total: 4500,
    itemCount: 3,
  };

  beforeEach(() => {
    cartService = {
      findByIdOrToken: jest.fn(),
      create: jest.fn(),
      addItem: jest.fn(),
      updateItem: jest.fn(),
      removeItem: jest.fn(),
      applyCoupon: jest.fn(),
      removeCoupon: jest.fn(),
      clear: jest.fn(),
      getCartTotals: jest.fn(),
    } as unknown as jest.Mocked<CartService>;

    resolver = new CartResolver(cartService);
  });

  // ── cart query ────────────────────────────────────────────

  describe('cart', () => {
    it('returns cart by id', async () => {
      cartService.findByIdOrToken.mockResolvedValue(mockCart as never);

      const result = await resolver.cart('cart-1', undefined);

      expect(cartService.findByIdOrToken).toHaveBeenCalledWith('cart-1', undefined);
      expect(result).toEqual(mockCart);
    });

    it('returns cart by token', async () => {
      cartService.findByIdOrToken.mockResolvedValue(mockCart as never);

      const result = await resolver.cart(undefined, 'cart-token-abc');

      expect(cartService.findByIdOrToken).toHaveBeenCalledWith(
        undefined,
        'cart-token-abc',
      );
      expect(result).toEqual(mockCart);
    });

    it('returns null when cart is not found', async () => {
      cartService.findByIdOrToken.mockResolvedValue(null);

      const result = await resolver.cart('missing', undefined);

      expect(result).toBeNull();
    });
  });

  // ── createCart ────────────────────────────────────────────

  describe('createCart', () => {
    it('returns cart and token on valid input', async () => {
      cartService.create.mockResolvedValue(mockCart as never);

      const result = await resolver.createCart({ currencyCode: 'USD' } as never);

      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
          token: 'cart-token-abc',
        }),
      );
    });

    it('accepts empty input using default currency code', async () => {
      cartService.create.mockResolvedValue(mockCart as never);

      const result = await resolver.createCart({} as never);

      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid currency code length', async () => {
      const result = await resolver.createCart({
        currencyCode: 'US',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'currencyCode' }),
          ]),
        }),
      );
      expect(cartService.create).not.toHaveBeenCalled();
    });
  });

  // ── addToCart ──────────────────────────────────────────────

  describe('addToCart', () => {
    const validInput = {
      cartId: 'cart-1',
      variantId: 'var-1',
      quantity: 2,
    };

    it('returns cart on successful add', async () => {
      cartService.addItem.mockResolvedValue(mockCart as never);

      const result = await resolver.addToCart(validInput as never);

      expect(cartService.addItem).toHaveBeenCalledWith('cart-1', 'var-1', 2);
      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null (variant not found)', async () => {
      cartService.addItem.mockResolvedValue(null);

      const result = await resolver.addToCart(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Variant not found',
          code: 'NOT_FOUND',
          entity: 'ProductVariant',
          entityId: 'var-1',
        }),
      );
    });

    it('returns VALIDATION_ERROR for zero quantity', async () => {
      const result = await resolver.addToCart({
        ...validInput,
        quantity: 0,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'quantity' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for quantity over 99', async () => {
      const result = await resolver.addToCart({
        ...validInput,
        quantity: 100,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'quantity' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty cartId', async () => {
      const result = await resolver.addToCart({
        ...validInput,
        cartId: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'cartId' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for empty variantId', async () => {
      const result = await resolver.addToCart({
        ...validInput,
        variantId: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'variantId' }),
          ]),
        }),
      );
    });

    it('returns INSUFFICIENT_STOCK when service throws InsufficientStockError', async () => {
      cartService.addItem.mockRejectedValue(
        new InsufficientStockError('var-1', 10, 5),
      );

      const result = await resolver.addToCart(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'INSUFFICIENT_STOCK',
          variantId: 'var-1',
          requested: 10,
          available: 5,
        }),
      );
    });

    it('rethrows non-domain errors', async () => {
      cartService.addItem.mockRejectedValue(new Error('DB error'));

      await expect(resolver.addToCart(validInput as never)).rejects.toThrow(
        'DB error',
      );
    });
  });

  // ── updateCartItem ────────────────────────────────────────

  describe('updateCartItem', () => {
    const validInput = {
      cartId: 'cart-1',
      variantId: 'var-1',
      quantity: 3,
    };

    it('returns cart on successful update', async () => {
      cartService.updateItem.mockResolvedValue(mockCart as never);

      const result = await resolver.updateCartItem(validInput as never);

      expect(cartService.updateItem).toHaveBeenCalledWith('cart-1', 'var-1', 3);
      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      cartService.updateItem.mockResolvedValue(null);

      const result = await resolver.updateCartItem(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart item not found',
          code: 'NOT_FOUND',
          entity: 'CartItem',
          entityId: 'cart-1:var-1',
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid quantity', async () => {
      const result = await resolver.updateCartItem({
        ...validInput,
        quantity: -1,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'quantity' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for non-integer quantity', async () => {
      const result = await resolver.updateCartItem({
        ...validInput,
        quantity: 2.5,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'quantity' }),
          ]),
        }),
      );
    });

    it('returns INSUFFICIENT_STOCK on InsufficientStockError', async () => {
      cartService.updateItem.mockRejectedValue(
        new InsufficientStockError('var-1', 50, 10),
      );

      const result = await resolver.updateCartItem(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'INSUFFICIENT_STOCK',
          variantId: 'var-1',
          requested: 50,
          available: 10,
        }),
      );
    });

    it('rethrows non-domain errors', async () => {
      cartService.updateItem.mockRejectedValue(new Error('Unexpected'));

      await expect(
        resolver.updateCartItem(validInput as never),
      ).rejects.toThrow('Unexpected');
    });
  });

  // ── removeCartItem ────────────────────────────────────────

  describe('removeCartItem', () => {
    it('returns cart on successful removal', async () => {
      cartService.removeItem.mockResolvedValue(mockCart as never);

      const result = await resolver.removeCartItem('cart-1', 'var-1');

      expect(cartService.removeItem).toHaveBeenCalledWith('cart-1', 'var-1');
      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns NOT_FOUND when service returns null', async () => {
      cartService.removeItem.mockResolvedValue(null);

      const result = await resolver.removeCartItem('cart-1', 'var-missing');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart item not found',
          code: 'NOT_FOUND',
          entity: 'CartItem',
          entityId: 'cart-1:var-missing',
        }),
      );
    });
  });

  // ── applyCoupon ───────────────────────────────────────────

  describe('applyCoupon', () => {
    it('returns cart on successful coupon application', async () => {
      cartService.applyCoupon.mockResolvedValue(mockCart as never);

      const result = await resolver.applyCoupon('cart-1', 'SAVE10');

      expect(cartService.applyCoupon).toHaveBeenCalledWith('cart-1', 'SAVE10');
      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns NOT_FOUND when cart does not exist', async () => {
      cartService.applyCoupon.mockResolvedValue(null);

      const result = await resolver.applyCoupon('missing-cart', 'SAVE10');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart not found',
          code: 'NOT_FOUND',
          entity: 'Cart',
          entityId: 'missing-cart',
        }),
      );
    });

    it('returns COUPON_ERROR when coupon is invalid', async () => {
      cartService.applyCoupon.mockRejectedValue(
        new CouponError('Coupon has expired', 'EXPIRED'),
      );

      const result = await resolver.applyCoupon('cart-1', 'OLD_CODE');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Coupon has expired',
          code: 'COUPON_ERROR',
          reason: 'EXPIRED',
        }),
      );
    });

    it('returns COUPON_ERROR for usage limit reached', async () => {
      cartService.applyCoupon.mockRejectedValue(
        new CouponError('Usage limit reached', 'USAGE_LIMIT_REACHED'),
      );

      const result = await resolver.applyCoupon('cart-1', 'USED_CODE');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'COUPON_ERROR',
          reason: 'USAGE_LIMIT_REACHED',
        }),
      );
    });

    it('rethrows non-CouponError errors', async () => {
      cartService.applyCoupon.mockRejectedValue(new Error('Network down'));

      await expect(
        resolver.applyCoupon('cart-1', 'SAVE10'),
      ).rejects.toThrow('Network down');
    });
  });

  // ── removeCoupon ──────────────────────────────────────────

  describe('removeCoupon', () => {
    it('returns cart on successful coupon removal', async () => {
      cartService.removeCoupon.mockResolvedValue(mockCart as never);

      const result = await resolver.removeCoupon('cart-1', 'SAVE10');

      expect(cartService.removeCoupon).toHaveBeenCalledWith('cart-1', 'SAVE10');
      expect(result).toEqual(
        expect.objectContaining({
          cart: expect.objectContaining({ id: 'cart-1' }),
        }),
      );
    });

    it('returns NOT_FOUND when cart does not exist', async () => {
      cartService.removeCoupon.mockResolvedValue(null);

      const result = await resolver.removeCoupon('missing-cart', 'SAVE10');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart not found',
          code: 'NOT_FOUND',
          entity: 'Cart',
          entityId: 'missing-cart',
        }),
      );
    });
  });

  // ── clearCart ──────────────────────────────────────────────

  describe('clearCart', () => {
    it('returns success when cart is cleared', async () => {
      cartService.clear.mockResolvedValue(true);

      const result = await resolver.clearCart('cart-1');

      expect(cartService.clear).toHaveBeenCalledWith('cart-1');
      expect(result).toEqual({ success: true });
    });

    it('returns NOT_FOUND when cart does not exist', async () => {
      cartService.clear.mockResolvedValue(null as never);

      const result = await resolver.clearCart('missing-cart');

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart not found',
          code: 'NOT_FOUND',
          entity: 'Cart',
          entityId: 'missing-cart',
        }),
      );
    });
  });

  // ── field resolvers ───────────────────────────────────────

  describe('field resolvers', () => {
    beforeEach(() => {
      cartService.getCartTotals.mockResolvedValue(mockTotals);
    });

    it('subtotal returns subtotal from cart totals', async () => {
      const result = await resolver.subtotal({ id: 'cart-1' } as never);

      expect(cartService.getCartTotals).toHaveBeenCalledWith('cart-1');
      expect(result).toBe(5000);
    });

    it('discountTotal returns discountTotal from cart totals', async () => {
      const result = await resolver.discountTotal({ id: 'cart-1' } as never);

      expect(result).toBe(500);
    });

    it('total returns total from cart totals', async () => {
      const result = await resolver.total({ id: 'cart-1' } as never);

      expect(result).toBe(4500);
    });

    it('itemCount returns itemCount from cart totals', async () => {
      const result = await resolver.itemCount({ id: 'cart-1' } as never);

      expect(result).toBe(3);
    });
  });
});

// ── CartItemResolver ──────────────────────────────────────

describe('CartItemResolver', () => {
  let resolver: CartItemResolver;

  beforeEach(() => {
    resolver = new CartItemResolver();
  });

  describe('unitPrice', () => {
    it('returns the first price amount when prices are available', () => {
      const parent = {
        quantity: 2,
        variant: { prices: [{ amount: 1500 }, { amount: 2000 }] },
      } as never;

      expect(resolver.unitPrice(parent)).toBe(1500);
    });

    it('returns 0 when prices array is empty', () => {
      const parent = {
        quantity: 2,
        variant: { prices: [] },
      } as never;

      expect(resolver.unitPrice(parent)).toBe(0);
    });

    it('returns 0 when variant has no prices property', () => {
      const parent = {
        quantity: 2,
        variant: {},
      } as never;

      expect(resolver.unitPrice(parent)).toBe(0);
    });

    it('returns 0 when variant is undefined', () => {
      const parent = {
        quantity: 2,
      } as never;

      expect(resolver.unitPrice(parent)).toBe(0);
    });
  });

  describe('lineTotal', () => {
    it('returns price * quantity', () => {
      const parent = {
        quantity: 3,
        variant: { prices: [{ amount: 1000 }] },
      } as never;

      expect(resolver.lineTotal(parent)).toBe(3000);
    });

    it('returns 0 when no prices', () => {
      const parent = {
        quantity: 3,
        variant: { prices: [] },
      } as never;

      expect(resolver.lineTotal(parent)).toBe(0);
    });

    it('returns 0 when variant is undefined', () => {
      const parent = {
        quantity: 5,
      } as never;

      expect(resolver.lineTotal(parent)).toBe(0);
    });
  });
});
