import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error.js';
import { CouponsService } from '../../pricing/services/coupons.service.js';
import { VariantPricesService } from '../../pricing/services/variant-prices.service.js';
import { InventoryService } from '../../inventory/services/inventory.service.js';
import { CartCacheService } from './cart-cache.service.js';

export interface CreateCartServiceInput {
  readonly currencyCode: string;
  readonly salesChannelId?: string;
  readonly metadata?: unknown;
}

export interface CartTotals {
  readonly subtotal: number;
  readonly discountTotal: number;
  readonly total: number;
  readonly itemCount: number;
}

const CART_INCLUDE = {
  items: {
    include: {
      variant: {
        include: { prices: true },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
  coupons: {
    include: {
      coupon: {
        include: { discount: true },
      },
    },
  },
} as const;

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly coupons: CouponsService,
    private readonly variantPrices: VariantPricesService,
    private readonly inventory: InventoryService,
    private readonly cartCache: CartCacheService,
  ) {}

  async create(input: CreateCartServiceInput, customerId?: string): Promise<unknown> {
    const token = randomUUID();

    if (customerId) {
      const existing = await this.prisma.cart.findFirst({
        where: { customerId, status: 'ACTIVE' },
        include: CART_INCLUDE,
      });

      if (existing) {
        return existing;
      }
    }

    const expiresAt = customerId ? undefined : new Date(Date.now() + THIRTY_DAYS_MS);

    const cart = await this.prisma.cart.create({
      data: {
        token,
        customerId,
        salesChannelId: input.salesChannelId,
        currencyCode: input.currencyCode,
        status: 'ACTIVE',
        metadata: input.metadata as never,
        expiresAt,
      },
      include: CART_INCLUDE,
    });

    this.logger.log(`Created cart ${cart.id} (token: ${token})`);
    return cart;
  }

  async findByIdOrToken(id?: string, token?: string): Promise<unknown | null> {
    if (!id && !token) return null;

    if (token) {
      const cached = await this.cartCache.get(token);
      if (cached) return cached;
    }

    const where = id
      ? { id, status: 'ACTIVE' as const }
      : { token: token!, status: 'ACTIVE' as const };

    const cart = await this.prisma.cart.findFirst({
      where,
      include: CART_INCLUDE,
    });

    if (cart) {
      await this.cartCache.set(cart.token, cart);
    }

    return cart;
  }

  async addItem(cartId: string, variantId: string, quantity: number): Promise<unknown> {
    // Load cart to get channel context
    const activeCart = await this.prisma.cart.findFirst({
      where: { id: cartId, status: 'ACTIVE' },
    });
    if (!activeCart) return null;

    // Validate variant exists and belongs to the cart's channel
    const channelFilter = activeCart.salesChannelId
      ? { product: { salesChannels: { some: { salesChannelId: activeCart.salesChannelId } } } }
      : {};

    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, deletedAt: null, ...channelFilter },
    });

    if (!variant) {
      return null;
    }

    const existingItem = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });

    const newQuantity = existingItem ? existingItem.quantity + quantity : quantity;

    const availability = await this.inventory.checkAvailability(variantId, newQuantity);
    if (!availability.available) {
      throw new InsufficientStockError(variantId, newQuantity, availability.currentStock);
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId, variantId } },
      create: { cartId, variantId, quantity },
      update: { quantity: newQuantity },
    });

    const cart = await this.loadCart(cartId);
    if (cart) {
      await this.invalidateCartCache(cartId);
    }

    return cart;
  }

  async updateItem(cartId: string, variantId: string, quantity: number): Promise<unknown | null> {
    const existingItem = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });

    if (!existingItem) return null;

    const availability = await this.inventory.checkAvailability(variantId, quantity);
    if (!availability.available) {
      throw new InsufficientStockError(variantId, quantity, availability.currentStock);
    }

    await this.prisma.cartItem.update({
      where: { cartId_variantId: { cartId, variantId } },
      data: { quantity },
    });

    const cart = await this.loadCart(cartId);
    if (cart) {
      await this.invalidateCartCache(cartId);
    }

    return cart;
  }

  async removeItem(cartId: string, variantId: string): Promise<unknown | null> {
    const existingItem = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });

    if (!existingItem) return null;

    await this.prisma.cartItem.delete({
      where: { cartId_variantId: { cartId, variantId } },
    });

    const cart = await this.loadCart(cartId);
    if (cart) {
      await this.invalidateCartCache(cartId);
    }

    return cart;
  }

  async clear(cartId: string): Promise<boolean> {
    const cart = await this.prisma.cart.findFirst({
      where: { id: cartId, status: 'ACTIVE' },
    });

    if (!cart) return false;

    await this.prisma.cartItem.deleteMany({
      where: { cartId },
    });

    await this.invalidateCartCache(cartId);
    return true;
  }

  async applyCoupon(cartId: string, code: string): Promise<unknown | null> {
    const cart = await this.prisma.cart.findFirst({
      where: { id: cartId, status: 'ACTIVE' },
    });

    if (!cart) return null;

    const totals = await this.getCartTotals(cartId);
    await this.coupons.validateCoupon(code, totals.subtotal, cart.salesChannelId ?? undefined);

    const coupon = await this.coupons.findByCode(code);
    if (!coupon) return null;

    await this.prisma.cartCoupon.upsert({
      where: {
        cartId_couponId: { cartId, couponId: (coupon as { id: string }).id },
      },
      create: {
        cartId,
        couponId: (coupon as { id: string }).id,
      },
      update: {},
    });

    await this.invalidateCartCache(cartId);

    return this.loadCart(cartId);
  }

  async removeCoupon(cartId: string, code: string): Promise<unknown | null> {
    const cart = await this.prisma.cart.findFirst({
      where: { id: cartId, status: 'ACTIVE' },
    });

    if (!cart) return null;

    const coupon = await this.coupons.findByCode(code);
    if (!coupon) return null;

    await this.prisma.cartCoupon.deleteMany({
      where: {
        cartId,
        couponId: (coupon as { id: string }).id,
      },
    });

    await this.invalidateCartCache(cartId);

    return this.loadCart(cartId);
  }

  async mergeGuestCart(guestToken: string, customerId: string): Promise<unknown | null> {
    const tokensToInvalidate: string[] = [guestToken];

    const result = await this.prisma.$transaction(async (tx) => {
      const guestCart = await tx.cart.findFirst({
        where: { token: guestToken, status: 'ACTIVE', customerId: null },
        include: CART_INCLUDE,
      });

      if (!guestCart) return null;

      const customerCart = await tx.cart.findFirst({
        where: { customerId, status: 'ACTIVE' },
        include: CART_INCLUDE,
      });

      if (!customerCart) {
        return tx.cart.update({
          where: { id: guestCart.id },
          data: { customerId, expiresAt: null },
          include: CART_INCLUDE,
        });
      }

      tokensToInvalidate.push((customerCart as { token: string }).token);

      // Propagate salesChannelId from guest cart if customer cart lacks one
      const guestChannelId = (guestCart as { salesChannelId?: string | null }).salesChannelId;
      const customerChannelId = (customerCart as { salesChannelId?: string | null }).salesChannelId;
      if (guestChannelId && !customerChannelId) {
        await tx.cart.update({
          where: { id: customerCart.id },
          data: { salesChannelId: guestChannelId },
        });
      }

      const guestItems = (
        guestCart as { items: readonly { variantId: string; quantity: number }[] }
      ).items;

      for (const guestItem of guestItems) {
        const existingItem = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: {
              cartId: customerCart.id,
              variantId: guestItem.variantId,
            },
          },
        });

        if (existingItem) {
          await tx.cartItem.update({
            where: {
              cartId_variantId: {
                cartId: customerCart.id,
                variantId: guestItem.variantId,
              },
            },
            data: { quantity: existingItem.quantity + guestItem.quantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: customerCart.id,
              variantId: guestItem.variantId,
              quantity: guestItem.quantity,
            },
          });
        }
      }

      await tx.cart.update({
        where: { id: guestCart.id },
        data: { status: 'MERGED' },
      });

      return tx.cart.findUniqueOrThrow({
        where: { id: customerCart.id },
        include: CART_INCLUDE,
      });
    });

    // Cache invalidation OUTSIDE transaction for atomicity
    for (const token of tokensToInvalidate) {
      await this.cartCache.invalidate(token);
    }

    return result;
  }

  async getCartTotals(cartId: string): Promise<CartTotals> {
    const cart = await this.loadCart(cartId);

    if (!cart) {
      return { subtotal: 0, discountTotal: 0, total: 0, itemCount: 0 };
    }

    const typedCart = cart as {
      salesChannelId: string | null;
      items: readonly {
        variantId: string;
        quantity: number;
        variant: { prices: readonly { amount: number }[] };
      }[];
      coupons: readonly {
        coupon: {
          discount: {
            type: string;
            value: number;
            maximumDiscountAmount?: number | null;
          };
        };
      }[];
    };

    let subtotal = 0;
    let itemCount = 0;

    for (const item of typedCart.items) {
      const price = await this.variantPrices.resolvePrice(
        item.variantId,
        undefined,
        undefined,
        typedCart.salesChannelId ?? undefined,
      );
      const unitPrice = (price as { amount: number } | null)?.amount ?? 0;
      subtotal += unitPrice * item.quantity;
      itemCount += item.quantity;
    }

    let discountTotal = 0;

    for (const cartCoupon of typedCart.coupons) {
      const { discount } = cartCoupon.coupon;
      let discountAmount = 0;

      switch (discount.type) {
        case 'PERCENTAGE':
          discountAmount = Math.floor((subtotal * discount.value) / 10_000);
          break;
        case 'FIXED_AMOUNT':
          discountAmount = discount.value;
          break;
        case 'FREE_SHIPPING':
          discountAmount = 0;
          break;
        default:
          discountAmount = 0;
      }

      if (
        discount.maximumDiscountAmount != null &&
        discountAmount > discount.maximumDiscountAmount
      ) {
        discountAmount = discount.maximumDiscountAmount;
      }

      discountTotal += discountAmount;
    }

    const total = Math.max(subtotal - discountTotal, 0);

    return { subtotal, discountTotal, total, itemCount };
  }

  private async loadCart(cartId: string): Promise<unknown | null> {
    return this.prisma.cart.findUnique({
      where: { id: cartId },
      include: CART_INCLUDE,
    });
  }

  private async invalidateCartCache(cartId: string): Promise<void> {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      select: { token: true },
    });

    if (cart) {
      await this.cartCache.invalidate(cart.token);
    }
  }
}
