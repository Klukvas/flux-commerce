import { Injectable, Logger } from '@nestjs/common';
import type { Checkout, CheckoutStep } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { CheckoutError } from '../../../common/errors/checkout.error.js';
import { InventoryService } from '../../inventory/services/inventory.service.js';
import { VariantPricesService } from '../../pricing/services/variant-prices.service.js';
import { TaxService } from '../../pricing/services/tax.service.js';
import { CouponsService } from '../../pricing/services/coupons.service.js';
import { ShippingRatesService } from '../../shipping/services/shipping-rates.service.js';
import { PaymentsService } from '../../payments/services/payments.service.js';
import { OrdersService, type OrderItemData } from '../../orders/services/orders.service.js';

const CHECKOUT_INCLUDE = {
  shippingAddress: true,
  billingAddress: true,
  shippingMethod: true,
  steps: { orderBy: { step: 'asc' as const } },
  cart: {
    include: {
      items: {
        include: {
          variant: {
            include: {
              prices: true,
              product: { select: { name: true } },
            },
          },
        },
      },
      coupons: {
        include: {
          coupon: { include: { discount: true } },
        },
      },
    },
  },
} as const;

const THIRTY_MINUTES_MS = 30 * 60 * 1000;

type CheckoutWithRelations = NonNullable<
  Awaited<ReturnType<PrismaService['checkout']['findUnique']>>
> & {
  cart: {
    items: Array<{
      variantId: string;
      quantity: number;
      variant: { sku: string; name: string; product: { name: string } };
    }>;
    coupons: Array<{
      coupon: {
        id: string;
        code: string;
        discount: { type: string; value: number; maximumDiscountAmount?: number | null };
      };
    }>;
  };
  shippingAddressId: string | null;
  billingAddressId: string | null;
  shippingMethodId: string | null;
};

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly variantPrices: VariantPricesService,
    private readonly taxService: TaxService,
    private readonly coupons: CouponsService,
    private readonly shippingRates: ShippingRatesService,
    private readonly payments: PaymentsService,
    private readonly orders: OrdersService,
  ) {}

  async create(cartId: string, customerId?: string): Promise<Checkout> {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: { items: true },
    });

    if (!cart || cart.status !== 'ACTIVE') {
      throw new CheckoutError('Cart not found or not active', 'CART_EMPTY');
    }

    if (cart.items.length === 0) {
      throw new CheckoutError('Cart is empty', 'CART_EMPTY');
    }

    const expiresAt = new Date(Date.now() + THIRTY_MINUTES_MS);

    const steps: CheckoutStep[] = [
      'EMAIL',
      'SHIPPING_ADDRESS',
      'SHIPPING_METHOD',
      'PAYMENT',
      'REVIEW',
    ];

    const checkout = await this.prisma.checkout.create({
      data: {
        cartId,
        customerId,
        salesChannelId: cart.salesChannelId,
        currencyCode: cart.currencyCode,
        expiresAt,
        steps: {
          create: steps.map((step) => ({ step, status: 'PENDING' })),
        },
      },
      include: CHECKOUT_INCLUDE,
    });

    this.logger.log(`Created checkout ${checkout.id} for cart ${cartId}`);
    return checkout;
  }

  async setEmail(checkoutId: string, email: string): Promise<Checkout> {
    await this.findActiveCheckout(checkoutId);

    return this.prisma.$transaction(async (tx) => {
      await tx.checkout.update({
        where: { id: checkoutId },
        data: { email, expiresAt: this.newExpiry() },
      });

      await tx.checkoutStepState.update({
        where: { checkoutId_step: { checkoutId, step: 'EMAIL' } },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return tx.checkout.findUniqueOrThrow({
        where: { id: checkoutId },
        include: CHECKOUT_INCLUDE,
      });
    });
  }

  async setShippingAddress(
    checkoutId: string,
    address: {
      firstName: string;
      lastName: string;
      company?: string;
      line1: string;
      line2?: string;
      city: string;
      state?: string;
      postalCode: string;
      countryCode: string;
      phone?: string;
    },
  ): Promise<Checkout> {
    await this.findActiveCheckout(checkoutId);

    return this.prisma.$transaction(async (tx) => {
      const snapshot = await tx.addressSnapshot.create({ data: address });

      await tx.checkout.update({
        where: { id: checkoutId },
        data: {
          shippingAddressId: snapshot.id,
          status: 'ADDRESS_SET',
          expiresAt: this.newExpiry(),
        },
      });

      await tx.checkoutStepState.update({
        where: { checkoutId_step: { checkoutId, step: 'SHIPPING_ADDRESS' } },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return tx.checkout.findUniqueOrThrow({
        where: { id: checkoutId },
        include: CHECKOUT_INCLUDE,
      });
    });
  }

  async setBillingAddress(
    checkoutId: string,
    address: {
      firstName: string;
      lastName: string;
      company?: string;
      line1: string;
      line2?: string;
      city: string;
      state?: string;
      postalCode: string;
      countryCode: string;
      phone?: string;
    },
    sameAsShipping: boolean = false,
  ): Promise<Checkout> {
    const checkout = await this.findActiveCheckout(checkoutId);

    let billingAddressId: string;

    if (sameAsShipping && checkout.shippingAddressId) {
      billingAddressId = checkout.shippingAddressId;
    } else {
      const snapshot = await this.prisma.addressSnapshot.create({ data: address });
      billingAddressId = snapshot.id;
    }

    await this.prisma.checkout.update({
      where: { id: checkoutId },
      data: { billingAddressId, expiresAt: this.newExpiry() },
    });

    return this.prisma.checkout.findUniqueOrThrow({
      where: { id: checkoutId },
      include: CHECKOUT_INCLUDE,
    });
  }

  async selectShippingMethod(checkoutId: string, shippingMethodId: string): Promise<Checkout> {
    const checkout = await this.findActiveCheckout(checkoutId);

    if (!checkout.shippingAddressId) {
      throw new CheckoutError(
        'Shipping address required before selecting method',
        'INCOMPLETE_STEPS',
      );
    }

    const shippingAddress = await this.prisma.addressSnapshot.findUnique({
      where: { id: checkout.shippingAddressId },
    });

    if (!shippingAddress) {
      throw new CheckoutError('Shipping address not found', 'INCOMPLETE_STEPS');
    }

    const rates = await this.shippingRates.getAvailableRates(
      shippingAddress.countryCode,
      shippingAddress.state ?? undefined,
      checkout.subtotal,
      checkout.currencyCode,
      checkout.salesChannelId ?? undefined,
    );

    const selectedRate = rates.find((r) => r.shippingMethodId === shippingMethodId);
    if (!selectedRate) {
      throw new CheckoutError(
        'Selected shipping method not available for this address',
        'SHIPPING_UNAVAILABLE',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.checkout.update({
        where: { id: checkoutId },
        data: {
          shippingMethodId,
          shippingTotal: selectedRate.price,
          status: 'SHIPPING_SELECTED',
          expiresAt: this.newExpiry(),
        },
      });

      await tx.checkoutStepState.update({
        where: { checkoutId_step: { checkoutId, step: 'SHIPPING_METHOD' } },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      return tx.checkout.findUniqueOrThrow({
        where: { id: checkoutId },
        include: CHECKOUT_INCLUDE,
      });
    });
  }

  async finalizeTotals(checkoutId: string): Promise<Checkout> {
    const checkout = (await this.findActiveCheckout(checkoutId)) as CheckoutWithRelations;

    // Verify required steps are complete
    const steps = await this.prisma.checkoutStepState.findMany({
      where: { checkoutId, step: { in: ['EMAIL', 'SHIPPING_ADDRESS', 'SHIPPING_METHOD'] } },
    });
    const completedSteps = new Set(
      steps.filter((s) => s.status === 'COMPLETED').map((s) => s.step),
    );
    const required: CheckoutStep[] = ['EMAIL', 'SHIPPING_ADDRESS', 'SHIPPING_METHOD'];
    const missing = required.filter((s) => !completedSteps.has(s));
    if (missing.length > 0) {
      throw new CheckoutError(
        `Required steps not complete: ${missing.join(', ')}`,
        'INCOMPLETE_STEPS',
      );
    }

    const fullCheckout = (await this.prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: CHECKOUT_INCLUDE,
    })) as CheckoutWithRelations;

    if (!fullCheckout) {
      throw new CheckoutError('Checkout not found', 'INCOMPLETE_STEPS');
    }

    const { cart } = fullCheckout;

    let subtotal = 0;
    for (const item of cart.items) {
      const price = await this.variantPrices.resolvePrice(
        item.variantId,
        undefined,
        undefined,
        fullCheckout.salesChannelId ?? undefined,
      );
      const unitPrice = (price as { amount: number } | null)?.amount ?? 0;
      subtotal += unitPrice * item.quantity;
    }

    // Calculate discount
    let discountTotal = 0;
    for (const cartCoupon of cart.coupons) {
      const { discount } = cartCoupon.coupon;
      let discountAmount = 0;
      if (discount.type === 'PERCENTAGE') {
        discountAmount = Math.floor((subtotal * discount.value) / 10_000);
      } else if (discount.type === 'FIXED_AMOUNT') {
        discountAmount = discount.value;
      }
      if (
        discount.maximumDiscountAmount != null &&
        discountAmount > discount.maximumDiscountAmount
      ) {
        discountAmount = discount.maximumDiscountAmount;
      }
      discountTotal += discountAmount;
    }

    // Calculate tax (use default tax category)
    const taxCategory = await this.prisma.taxCategory.findFirst({ where: { isDefault: true } });
    let taxTotal = 0;
    if (taxCategory && fullCheckout.shippingAddressId) {
      const shippingAddr = await this.prisma.addressSnapshot.findUnique({
        where: { id: fullCheckout.shippingAddressId },
      });
      if (shippingAddr) {
        const taxResult = await this.taxService.calculateTax(
          taxCategory.id,
          shippingAddr.countryCode,
          shippingAddr.state ?? undefined,
          subtotal - discountTotal,
        );
        taxTotal = (taxResult as { taxAmount: number }).taxAmount;
      }
    }

    const grandTotal = subtotal - discountTotal + taxTotal + (fullCheckout.shippingTotal ?? 0);

    // Reserve inventory for each item
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { isActive: true },
      orderBy: { priority: 'asc' },
    });

    if (warehouse) {
      const expiresAt = this.newExpiry();
      const reservedIds: string[] = [];
      try {
        for (const item of cart.items) {
          const reservation = await this.inventory.reserveStock(
            item.variantId,
            warehouse.id,
            item.quantity,
            expiresAt,
            checkoutId,
          );
          reservedIds.push(reservation.id);
        }
      } catch (error) {
        // Compensate: release already-reserved items
        for (const resId of reservedIds) {
          try {
            await this.inventory.releaseReservation(resId);
          } catch {
            // Best effort release -- cleanup processor will handle the rest
          }
        }
        throw error;
      }
    }

    await this.prisma.checkout.update({
      where: { id: checkoutId },
      data: {
        subtotal,
        discountTotal,
        taxTotal,
        grandTotal,
        status: 'TOTALS_FINALIZED',
        expiresAt: this.newExpiry(),
      },
    });

    return this.prisma.checkout.findUniqueOrThrow({
      where: { id: checkoutId },
      include: CHECKOUT_INCLUDE,
    });
  }

  async finalizeCheckout(checkoutId: string): Promise<{ order: unknown; paymentIntent: unknown }> {
    // Atomic concurrency guard: claim the checkout for processing
    const claimed = await this.prisma.checkout.updateMany({
      where: { id: checkoutId, status: 'TOTALS_FINALIZED' },
      data: { status: 'PAYMENT_INITIATED' },
    });
    if (claimed.count === 0) {
      throw new CheckoutError('Checkout not ready or already being processed', 'INCOMPLETE_STEPS');
    }

    // Fetch the full checkout for processing
    const checkout = (await this.prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: CHECKOUT_INCLUDE,
    })) as CheckoutWithRelations;

    if (!checkout) {
      throw new CheckoutError('Checkout not found', 'INCOMPLETE_STEPS');
    }

    if (!checkout.email || !checkout.shippingAddressId || !checkout.billingAddressId) {
      throw new CheckoutError('Checkout missing required fields', 'INCOMPLETE_STEPS');
    }

    const { cart } = checkout;

    const shippingAddress = await this.prisma.addressSnapshot.findUniqueOrThrow({
      where: { id: checkout.shippingAddressId },
    });

    const billingAddress =
      checkout.billingAddressId === checkout.shippingAddressId
        ? shippingAddress
        : await this.prisma.addressSnapshot.findUniqueOrThrow({
            where: { id: checkout.billingAddressId },
          });

    const shippingMethod = checkout.shippingMethodId
      ? await this.prisma.shippingMethod.findUnique({
          where: { id: checkout.shippingMethodId },
        })
      : null;

    // Build order items with snapshots
    const orderItems: OrderItemData[] = [];
    for (const item of cart.items) {
      const price = await this.variantPrices.resolvePrice(item.variantId);
      const unitPrice = (price as { amount: number } | null)?.amount ?? 0;
      const lineTotal = unitPrice * item.quantity;

      orderItems.push({
        variantId: item.variantId,
        sku: item.variant.sku,
        productName: item.variant.product.name,
        variantName: item.variant.name,
        quantity: item.quantity,
        unitPrice,
        taxAmount: 0,
        discountAmount: 0,
        lineTotal,
      });
    }

    // Create order
    const order = await this.orders.createFromCheckout({
      customerId: checkout.customerId ?? undefined,
      salesChannelId: checkout.salesChannelId ?? undefined,
      email: checkout.email,
      shippingAddress: {
        firstName: shippingAddress.firstName,
        lastName: shippingAddress.lastName,
        company: shippingAddress.company ?? undefined,
        line1: shippingAddress.line1,
        line2: shippingAddress.line2 ?? undefined,
        city: shippingAddress.city,
        state: shippingAddress.state ?? undefined,
        postalCode: shippingAddress.postalCode,
        countryCode: shippingAddress.countryCode,
        phone: shippingAddress.phone ?? undefined,
      },
      billingAddress: {
        firstName: billingAddress.firstName,
        lastName: billingAddress.lastName,
        company: billingAddress.company ?? undefined,
        line1: billingAddress.line1,
        line2: billingAddress.line2 ?? undefined,
        city: billingAddress.city,
        state: billingAddress.state ?? undefined,
        postalCode: billingAddress.postalCode,
        countryCode: billingAddress.countryCode,
        phone: billingAddress.phone ?? undefined,
      },
      shippingMethodName: shippingMethod?.name ?? 'Standard',
      items: orderItems,
      subtotal: checkout.subtotal,
      shippingTotal: checkout.shippingTotal,
      taxTotal: checkout.taxTotal,
      discountTotal: checkout.discountTotal,
      grandTotal: checkout.grandTotal,
      currencyCode: checkout.currencyCode,
    });

    // Create payment intent with saga rollback on failure
    let paymentIntent;
    try {
      paymentIntent = await this.payments.createIntent(
        (order as { id: string }).id,
        checkout.grandTotal,
        checkout.currencyCode,
      );
    } catch (error) {
      // Compensate: cancel the dangling order
      try {
        await this.orders.cancel((order as { id: string }).id, 'Payment intent creation failed');
      } catch {
        this.logger.error(
          `Failed to cancel order after payment failure: ${(order as { id: string }).id}`,
        );
      }
      // Reset checkout status so it can be retried
      await this.prisma.checkout.update({
        where: { id: checkoutId },
        data: { status: 'TOTALS_FINALIZED' },
      });
      throw error;
    }

    // Increment coupon usage
    for (const cartCoupon of cart.coupons) {
      await this.coupons.incrementUsage(cartCoupon.coupon.id);
    }

    // Mark cart as CONVERTED
    await this.prisma.cart.update({
      where: { id: checkout.cartId },
      data: { status: 'CONVERTED' },
    });

    // Mark checkout as COMPLETED
    await this.prisma.checkout.update({
      where: { id: checkoutId },
      data: { status: 'COMPLETED' },
    });

    await this.completeStep(checkoutId, 'PAYMENT');
    await this.completeStep(checkoutId, 'REVIEW');

    this.logger.log(
      `Finalized checkout ${checkoutId} → order ${(order as { number: string }).number}`,
    );

    return { order, paymentIntent };
  }

  async findById(checkoutId: string): Promise<Checkout | null> {
    return this.prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: CHECKOUT_INCLUDE,
    });
  }

  private async findActiveCheckout(
    checkoutId: string,
  ): Promise<Checkout & { shippingAddressId: string | null; billingAddressId: string | null }> {
    const checkout = await this.prisma.checkout.findUnique({
      where: { id: checkoutId },
    });

    if (!checkout) {
      throw new CheckoutError('Checkout not found', 'INCOMPLETE_STEPS');
    }

    if (checkout.status === 'COMPLETED' || checkout.status === 'EXPIRED') {
      throw new CheckoutError(`Checkout is ${checkout.status.toLowerCase()}`, 'INCOMPLETE_STEPS');
    }

    if (checkout.expiresAt < new Date()) {
      await this.prisma.checkout.update({
        where: { id: checkoutId },
        data: { status: 'EXPIRED' },
      });
      throw new CheckoutError('Checkout has expired', 'INCOMPLETE_STEPS');
    }

    return checkout;
  }

  private async completeStep(checkoutId: string, step: CheckoutStep): Promise<void> {
    await this.prisma.checkoutStepState.update({
      where: { checkoutId_step: { checkoutId, step } },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  }

  private newExpiry(): Date {
    return new Date(Date.now() + THIRTY_MINUTES_MS);
  }
}
