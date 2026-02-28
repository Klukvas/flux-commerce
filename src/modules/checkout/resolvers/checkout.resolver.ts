import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { CheckoutError } from '../../../common/errors/checkout.error.js';
import { CheckoutErrorReasonGql } from '../../../common/graphql/shared-payloads.model.js';
import { CheckoutModel } from '../models/checkout.model.js';
import {
  CreateCheckoutPayload,
  CheckoutStepPayload,
  FinalizeCheckoutPayload,
} from '../models/checkout-payloads.model.js';
import { CreateCheckoutInput, createCheckoutSchema } from '../dto/create-checkout.input.js';
import { SetCheckoutEmailInput, setCheckoutEmailSchema } from '../dto/set-checkout-email.input.js';
import { SetAddressInput, setAddressSchema } from '../dto/set-address.input.js';
import {
  SelectShippingMethodInput,
  selectShippingMethodSchema,
} from '../dto/select-shipping-method.input.js';
import { FinalizeCheckoutInput, finalizeCheckoutSchema } from '../dto/finalize-checkout.input.js';
import { CheckoutService } from '../services/checkout.service.js';

@Resolver(() => CheckoutModel)
export class CheckoutResolver {
  constructor(private readonly checkoutService: CheckoutService) {}

  // ── Queries ──────────────────────────────────────────────────

  @Public()
  @Query(() => CheckoutModel, { nullable: true })
  async checkout(@Args('id') id: string): Promise<CheckoutModel | null> {
    return this.checkoutService.findById(id) as Promise<CheckoutModel | null>;
  }

  // ── Mutations ────────────────────────────────────────────────

  @Public()
  @Mutation(() => CreateCheckoutPayload)
  async createCheckout(
    @Args('input') input: CreateCheckoutInput,
  ): Promise<typeof CreateCheckoutPayload> {
    const validation = createCheckoutSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const checkout = await this.checkoutService.create(validation.data.cartId);
      return { checkout: checkout as unknown as CheckoutModel } as typeof CreateCheckoutPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => CheckoutStepPayload)
  async setCheckoutEmail(
    @Args('input') input: SetCheckoutEmailInput,
  ): Promise<typeof CheckoutStepPayload> {
    const validation = setCheckoutEmailSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const checkout = await this.checkoutService.setEmail(
        validation.data.checkoutId,
        validation.data.email,
      );
      return { checkout: checkout as unknown as CheckoutModel } as typeof CheckoutStepPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => CheckoutStepPayload)
  async setShippingAddress(
    @Args('input') input: SetAddressInput,
  ): Promise<typeof CheckoutStepPayload> {
    const validation = setAddressSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const { checkoutId, sameAsShipping: _, ...address } = validation.data;
      const checkout = await this.checkoutService.setShippingAddress(checkoutId, address);
      return { checkout: checkout as unknown as CheckoutModel } as typeof CheckoutStepPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => CheckoutStepPayload)
  async setBillingAddress(
    @Args('input') input: SetAddressInput,
  ): Promise<typeof CheckoutStepPayload> {
    const validation = setAddressSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const { checkoutId, sameAsShipping, ...address } = validation.data;
      const checkout = await this.checkoutService.setBillingAddress(
        checkoutId,
        address,
        sameAsShipping,
      );
      return { checkout: checkout as unknown as CheckoutModel } as typeof CheckoutStepPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => CheckoutStepPayload)
  async selectShippingMethod(
    @Args('input') input: SelectShippingMethodInput,
  ): Promise<typeof CheckoutStepPayload> {
    const validation = selectShippingMethodSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      };
    }

    try {
      const checkout = await this.checkoutService.selectShippingMethod(
        validation.data.checkoutId,
        validation.data.shippingMethodId,
      );
      return { checkout: checkout as unknown as CheckoutModel } as typeof CheckoutStepPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => FinalizeCheckoutPayload)
  async finalizeCheckout(
    @Args('input') input: FinalizeCheckoutInput,
  ): Promise<typeof FinalizeCheckoutPayload> {
    const validation = finalizeCheckoutSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Checkout not found',
        code: 'NOT_FOUND',
        entity: 'Checkout',
        entityId: input.checkoutId,
      };
    }

    try {
      const result = await this.checkoutService.finalizeCheckout(validation.data.checkoutId);
      return result as typeof FinalizeCheckoutPayload;
    } catch (error) {
      if (error instanceof CheckoutError) {
        return {
          message: error.message,
          code: 'CHECKOUT_ERROR',
          reason: error.reason as unknown as CheckoutErrorReasonGql,
        };
      }
      throw error;
    }
  }
}
