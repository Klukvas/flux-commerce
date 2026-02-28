import { PaymentsResolver } from './payments.resolver';
import { PaymentsService } from '../services/payments.service';
import { PaymentError } from '../../../common/errors/payment.error';

describe('PaymentsResolver', () => {
  let resolver: PaymentsResolver;
  let payments: jest.Mocked<PaymentsService>;

  const mockPaymentIntent = {
    id: 'pi-1',
    orderId: '550e8400-e29b-41d4-a716-446655440000',
    provider: 'stripe',
    externalId: 'pi_ext_123',
    status: 'REQUIRES_PAYMENT',
    amount: 5000,
    currencyCode: 'USD',
  };

  const mockRefund = {
    id: 'ref-1',
    paymentIntentId: 'pi-1',
    amount: 2000,
    reason: 'Defective item',
    status: 'COMPLETED',
  };

  beforeEach(() => {
    payments = {
      findIntentByOrderId: jest.fn(),
      processRefund: jest.fn(),
      createIntent: jest.fn(),
    } as unknown as jest.Mocked<PaymentsService>;

    resolver = new PaymentsResolver(payments);
  });

  // ── paymentIntent query ───────────────────────────────────

  describe('paymentIntent', () => {
    it('returns payment intent by orderId', async () => {
      payments.findIntentByOrderId.mockResolvedValue(mockPaymentIntent as never);

      const result = await resolver.paymentIntent('550e8400-e29b-41d4-a716-446655440000');

      expect(payments.findIntentByOrderId).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440000',
      );
      expect(result).toEqual(mockPaymentIntent);
    });

    it('returns null when payment intent not found', async () => {
      payments.findIntentByOrderId.mockResolvedValue(null);

      const result = await resolver.paymentIntent('missing');

      expect(result).toBeNull();
    });
  });

  // ── refundPayment mutation ────────────────────────────────

  describe('refundPayment', () => {
    it('returns refund on valid input', async () => {
      payments.processRefund.mockResolvedValue(mockRefund as never);

      const result = await resolver.refundPayment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 2000,
        reason: 'Defective item',
      } as never);

      expect(payments.processRefund).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440000',
        2000,
        'Defective item',
      );
      expect(result).toEqual(
        expect.objectContaining({ refund: mockRefund }),
      );
    });

    it('returns validation error for non-UUID orderId', async () => {
      const result = await resolver.refundPayment({
        orderId: 'not-a-uuid',
        amount: 2000,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(payments.processRefund).not.toHaveBeenCalled();
    });

    it('returns validation error for non-positive amount', async () => {
      const result = await resolver.refundPayment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 0,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(payments.processRefund).not.toHaveBeenCalled();
    });

    it('returns validation error for negative amount', async () => {
      const result = await resolver.refundPayment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: -100,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      );
    });

    it('returns PAYMENT_ERROR on PaymentError', async () => {
      payments.processRefund.mockRejectedValue(
        new PaymentError('Refund amount exceeds original payment'),
      );

      const result = await resolver.refundPayment({
        orderId: '550e8400-e29b-41d4-a716-446655440000',
        amount: 99999,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Refund amount exceeds original payment',
          code: 'PAYMENT_ERROR',
        }),
      );
    });

    it('rethrows non-PaymentError', async () => {
      payments.processRefund.mockRejectedValue(new Error('Stripe API down'));

      await expect(
        resolver.refundPayment({
          orderId: '550e8400-e29b-41d4-a716-446655440000',
          amount: 1000,
        } as never),
      ).rejects.toThrow('Stripe API down');
    });
  });
});
