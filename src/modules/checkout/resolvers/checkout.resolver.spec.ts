import { CheckoutResolver } from './checkout.resolver';
import { CheckoutService } from '../services/checkout.service';
import { CheckoutError } from '../../../common/errors/checkout.error';

describe('CheckoutResolver', () => {
  let resolver: CheckoutResolver;
  let checkoutService: jest.Mocked<CheckoutService>;

  const validUuid = '550e8400-e29b-41d4-a716-446655440000';
  const validUuid2 = '660e8400-e29b-41d4-a716-446655440001';

  const mockCheckout = {
    id: validUuid,
    cartId: 'cart-1',
    email: 'test@example.com',
    status: 'PENDING',
    shippingAddress: null,
    billingAddress: null,
    shippingMethodId: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };

  beforeEach(() => {
    checkoutService = {
      findById: jest.fn(),
      create: jest.fn(),
      setEmail: jest.fn(),
      setShippingAddress: jest.fn(),
      setBillingAddress: jest.fn(),
      selectShippingMethod: jest.fn(),
      finalizeCheckout: jest.fn(),
    } as unknown as jest.Mocked<CheckoutService>;

    resolver = new CheckoutResolver(checkoutService);
  });

  // ── checkout query ────────────────────────────────────────

  describe('checkout', () => {
    it('returns checkout by id', async () => {
      checkoutService.findById.mockResolvedValue(mockCheckout as never);

      const result = await resolver.checkout(validUuid);

      expect(checkoutService.findById).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(mockCheckout);
    });

    it('returns null when checkout is not found', async () => {
      checkoutService.findById.mockResolvedValue(null);

      const result = await resolver.checkout('missing-id');

      expect(result).toBeNull();
    });
  });

  // ── createCheckout ────────────────────────────────────────

  describe('createCheckout', () => {
    it('returns checkout on valid input', async () => {
      checkoutService.create.mockResolvedValue(mockCheckout as never);

      const result = await resolver.createCheckout({
        cartId: validUuid,
      } as never);

      expect(checkoutService.create).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(
        expect.objectContaining({
          checkout: expect.objectContaining({ id: validUuid }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid cartId (not UUID)', async () => {
      const result = await resolver.createCheckout({
        cartId: 'not-a-uuid',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'cartId' }),
          ]),
        }),
      );
      expect(checkoutService.create).not.toHaveBeenCalled();
    });

    it('returns CHECKOUT_ERROR when service throws CheckoutError', async () => {
      checkoutService.create.mockRejectedValue(
        new CheckoutError('Cart is empty', 'CART_EMPTY'),
      );

      const result = await resolver.createCheckout({
        cartId: validUuid,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cart is empty',
          code: 'CHECKOUT_ERROR',
          reason: 'CART_EMPTY',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.create.mockRejectedValue(new Error('DB error'));

      await expect(
        resolver.createCheckout({ cartId: validUuid } as never),
      ).rejects.toThrow('DB error');
    });
  });

  // ── setCheckoutEmail ──────────────────────────────────────

  describe('setCheckoutEmail', () => {
    const validInput = {
      checkoutId: validUuid,
      email: 'customer@example.com',
    };

    it('returns checkout on valid input', async () => {
      checkoutService.setEmail.mockResolvedValue(mockCheckout as never);

      const result = await resolver.setCheckoutEmail(validInput as never);

      expect(checkoutService.setEmail).toHaveBeenCalledWith(
        validUuid,
        'customer@example.com',
      );
      expect(result).toEqual(
        expect.objectContaining({
          checkout: expect.objectContaining({ id: validUuid }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid checkoutId', async () => {
      const result = await resolver.setCheckoutEmail({
        checkoutId: 'not-uuid',
        email: 'customer@example.com',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'checkoutId' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid email', async () => {
      const result = await resolver.setCheckoutEmail({
        checkoutId: validUuid,
        email: 'not-an-email',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'email' }),
          ]),
        }),
      );
    });

    it('returns CHECKOUT_ERROR on CheckoutError from service', async () => {
      checkoutService.setEmail.mockRejectedValue(
        new CheckoutError('Checkout already finalized', 'INCOMPLETE_STEPS'),
      );

      const result = await resolver.setCheckoutEmail(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'INCOMPLETE_STEPS',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.setEmail.mockRejectedValue(new Error('Timeout'));

      await expect(
        resolver.setCheckoutEmail(validInput as never),
      ).rejects.toThrow('Timeout');
    });
  });

  // ── setShippingAddress ────────────────────────────────────

  describe('setShippingAddress', () => {
    const validInput = {
      checkoutId: validUuid,
      firstName: 'John',
      lastName: 'Doe',
      line1: '123 Main St',
      city: 'Anytown',
      postalCode: '12345',
      countryCode: 'US',
    };

    it('returns checkout on valid input', async () => {
      checkoutService.setShippingAddress.mockResolvedValue(
        mockCheckout as never,
      );

      const result = await resolver.setShippingAddress(validInput as never);

      expect(checkoutService.setShippingAddress).toHaveBeenCalledWith(
        validUuid,
        expect.objectContaining({
          firstName: 'John',
          lastName: 'Doe',
          line1: '123 Main St',
          city: 'Anytown',
          postalCode: '12345',
          countryCode: 'US',
        }),
      );
      expect(result).toEqual(
        expect.objectContaining({
          checkout: expect.objectContaining({ id: validUuid }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for missing required fields', async () => {
      const result = await resolver.setShippingAddress({
        checkoutId: validUuid,
        firstName: '',
        lastName: 'Doe',
        line1: '123 Main St',
        city: 'Anytown',
        postalCode: '12345',
        countryCode: 'US',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'firstName' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid country code', async () => {
      const result = await resolver.setShippingAddress({
        ...validInput,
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

    it('returns VALIDATION_ERROR for invalid checkoutId', async () => {
      const result = await resolver.setShippingAddress({
        ...validInput,
        checkoutId: 'not-uuid',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns CHECKOUT_ERROR on CheckoutError', async () => {
      checkoutService.setShippingAddress.mockRejectedValue(
        new CheckoutError('Shipping unavailable', 'SHIPPING_UNAVAILABLE'),
      );

      const result = await resolver.setShippingAddress(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'SHIPPING_UNAVAILABLE',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.setShippingAddress.mockRejectedValue(
        new Error('Network issue'),
      );

      await expect(
        resolver.setShippingAddress(validInput as never),
      ).rejects.toThrow('Network issue');
    });

    it('strips sameAsShipping before passing to service', async () => {
      checkoutService.setShippingAddress.mockResolvedValue(
        mockCheckout as never,
      );

      await resolver.setShippingAddress({
        ...validInput,
        sameAsShipping: true,
      } as never);

      const callArgs = checkoutService.setShippingAddress.mock.calls[0][1];
      expect(callArgs).not.toHaveProperty('sameAsShipping');
      expect(callArgs).not.toHaveProperty('checkoutId');
    });
  });

  // ── setBillingAddress ─────────────────────────────────────

  describe('setBillingAddress', () => {
    const validInput = {
      checkoutId: validUuid,
      firstName: 'Jane',
      lastName: 'Doe',
      line1: '456 Oak Ave',
      city: 'Othertown',
      postalCode: '54321',
      countryCode: 'US',
      sameAsShipping: false,
    };

    it('returns checkout on valid input', async () => {
      checkoutService.setBillingAddress.mockResolvedValue(
        mockCheckout as never,
      );

      const result = await resolver.setBillingAddress(validInput as never);

      expect(checkoutService.setBillingAddress).toHaveBeenCalledWith(
        validUuid,
        expect.objectContaining({
          firstName: 'Jane',
          lastName: 'Doe',
        }),
        false,
      );
      expect(result).toEqual(
        expect.objectContaining({
          checkout: expect.objectContaining({ id: validUuid }),
        }),
      );
    });

    it('passes sameAsShipping flag to service', async () => {
      checkoutService.setBillingAddress.mockResolvedValue(
        mockCheckout as never,
      );

      await resolver.setBillingAddress({
        ...validInput,
        sameAsShipping: true,
      } as never);

      expect(checkoutService.setBillingAddress).toHaveBeenCalledWith(
        validUuid,
        expect.anything(),
        true,
      );
    });

    it('returns VALIDATION_ERROR for missing required fields', async () => {
      const result = await resolver.setBillingAddress({
        ...validInput,
        line1: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'line1' }),
          ]),
        }),
      );
    });

    it('returns CHECKOUT_ERROR on CheckoutError', async () => {
      checkoutService.setBillingAddress.mockRejectedValue(
        new CheckoutError('Payment failed', 'PAYMENT_FAILED'),
      );

      const result = await resolver.setBillingAddress(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'PAYMENT_FAILED',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.setBillingAddress.mockRejectedValue(
        new Error('Server error'),
      );

      await expect(
        resolver.setBillingAddress(validInput as never),
      ).rejects.toThrow('Server error');
    });
  });

  // ── selectShippingMethod ──────────────────────────────────

  describe('selectShippingMethod', () => {
    const validInput = {
      checkoutId: validUuid,
      shippingMethodId: validUuid2,
    };

    it('returns checkout on valid input', async () => {
      checkoutService.selectShippingMethod.mockResolvedValue(
        mockCheckout as never,
      );

      const result = await resolver.selectShippingMethod(validInput as never);

      expect(checkoutService.selectShippingMethod).toHaveBeenCalledWith(
        validUuid,
        validUuid2,
      );
      expect(result).toEqual(
        expect.objectContaining({
          checkout: expect.objectContaining({ id: validUuid }),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid checkoutId', async () => {
      const result = await resolver.selectShippingMethod({
        checkoutId: 'bad-id',
        shippingMethodId: validUuid2,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'checkoutId' }),
          ]),
        }),
      );
    });

    it('returns VALIDATION_ERROR for invalid shippingMethodId', async () => {
      const result = await resolver.selectShippingMethod({
        checkoutId: validUuid,
        shippingMethodId: 'bad-id',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([
            expect.objectContaining({ field: 'shippingMethodId' }),
          ]),
        }),
      );
    });

    it('returns CHECKOUT_ERROR on CheckoutError', async () => {
      checkoutService.selectShippingMethod.mockRejectedValue(
        new CheckoutError('Shipping unavailable for region', 'SHIPPING_UNAVAILABLE'),
      );

      const result = await resolver.selectShippingMethod(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'SHIPPING_UNAVAILABLE',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.selectShippingMethod.mockRejectedValue(
        new Error('Service down'),
      );

      await expect(
        resolver.selectShippingMethod(validInput as never),
      ).rejects.toThrow('Service down');
    });
  });

  // ── finalizeCheckout ──────────────────────────────────────

  describe('finalizeCheckout', () => {
    const validInput = {
      checkoutId: validUuid,
    };

    it('returns result from service on valid input', async () => {
      const finalizeResult = {
        order: { id: 'order-1', orderNumber: 'ORD-001' },
      };
      checkoutService.finalizeCheckout.mockResolvedValue(
        finalizeResult as never,
      );

      const result = await resolver.finalizeCheckout(validInput as never);

      expect(checkoutService.finalizeCheckout).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(finalizeResult);
    });

    it('returns NOT_FOUND for invalid checkoutId (not UUID)', async () => {
      const result = await resolver.finalizeCheckout({
        checkoutId: 'not-a-uuid',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Checkout not found',
          code: 'NOT_FOUND',
          entity: 'Checkout',
          entityId: 'not-a-uuid',
        }),
      );
      expect(checkoutService.finalizeCheckout).not.toHaveBeenCalled();
    });

    it('returns CHECKOUT_ERROR for INSUFFICIENT_STOCK', async () => {
      checkoutService.finalizeCheckout.mockRejectedValue(
        new CheckoutError('Insufficient stock', 'INSUFFICIENT_STOCK'),
      );

      const result = await resolver.finalizeCheckout(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'INSUFFICIENT_STOCK',
        }),
      );
    });

    it('returns CHECKOUT_ERROR for PAYMENT_FAILED', async () => {
      checkoutService.finalizeCheckout.mockRejectedValue(
        new CheckoutError('Payment declined', 'PAYMENT_FAILED'),
      );

      const result = await resolver.finalizeCheckout(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Payment declined',
          code: 'CHECKOUT_ERROR',
          reason: 'PAYMENT_FAILED',
        }),
      );
    });

    it('returns CHECKOUT_ERROR for PRICE_CHANGED', async () => {
      checkoutService.finalizeCheckout.mockRejectedValue(
        new CheckoutError('Prices have changed', 'PRICE_CHANGED'),
      );

      const result = await resolver.finalizeCheckout(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'PRICE_CHANGED',
        }),
      );
    });

    it('returns CHECKOUT_ERROR for INCOMPLETE_STEPS', async () => {
      checkoutService.finalizeCheckout.mockRejectedValue(
        new CheckoutError('Complete all steps first', 'INCOMPLETE_STEPS'),
      );

      const result = await resolver.finalizeCheckout(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'CHECKOUT_ERROR',
          reason: 'INCOMPLETE_STEPS',
        }),
      );
    });

    it('rethrows non-CheckoutError errors', async () => {
      checkoutService.finalizeCheckout.mockRejectedValue(
        new Error('Unexpected failure'),
      );

      await expect(
        resolver.finalizeCheckout(validInput as never),
      ).rejects.toThrow('Unexpected failure');
    });

    it('passes optional paymentMethodId and paymentToken through validation', async () => {
      checkoutService.finalizeCheckout.mockResolvedValue({
        order: { id: 'order-1' },
      } as never);

      const result = await resolver.finalizeCheckout({
        checkoutId: validUuid,
        paymentMethodId: 'pm_abc',
        paymentToken: 'tok_xyz',
      } as never);

      expect(checkoutService.finalizeCheckout).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(
        expect.objectContaining({
          order: expect.objectContaining({ id: 'order-1' }),
        }),
      );
    });
  });
});
