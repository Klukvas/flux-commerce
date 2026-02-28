import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import { PaymentIntentModel } from '../models/payment-intent.model.js';
import { RefundPaymentPayload } from '../models/payment-payloads.model.js';
import { ProcessRefundInput, processRefundSchema } from '../dto/process-refund.input.js';
import { PaymentsService } from '../services/payments.service.js';

@Resolver()
export class PaymentsResolver {
  constructor(private readonly payments: PaymentsService) {}

  @Roles('admin', 'superadmin')
  @Query(() => PaymentIntentModel, { nullable: true })
  async paymentIntent(@Args('orderId') orderId: string): Promise<PaymentIntentModel | null> {
    return this.payments.findIntentByOrderId(orderId) as Promise<PaymentIntentModel | null>;
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => RefundPaymentPayload)
  async refundPayment(
    @Args('input') input: ProcessRefundInput,
  ): Promise<typeof RefundPaymentPayload> {
    const validation = processRefundSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
      };
    }

    try {
      const refund = await this.payments.processRefund(
        validation.data.orderId,
        validation.data.amount,
        validation.data.reason,
      );
      return { refund } as typeof RefundPaymentPayload;
    } catch (error) {
      if (error instanceof PaymentError) {
        return { message: error.message, code: 'PAYMENT_ERROR' };
      }
      throw error;
    }
  }
}
