import { Resolver, Query, Mutation, Args, Int, ResolveField, Parent } from '@nestjs/graphql';
import { Public } from '../../../common/decorators/public.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { CouponError } from '../../../common/errors/coupon.error.js';
import { CouponErrorReason } from '../../../common/graphql/shared-payloads.model.js';
import { InsufficientStockError } from '../../../common/errors/insufficient-stock.error.js';
import { CartModel } from '../models/cart.model.js';
import { CartItemModel } from '../models/cart-item.model.js';
import {
  CreateCartPayload,
  AddToCartPayload,
  UpdateCartItemPayload,
  RemoveCartItemPayload,
  ApplyCouponPayload,
  RemoveCouponPayload,
  ClearCartPayload,
} from '../models/cart-payloads.model.js';
import { CreateCartInput, createCartSchema } from '../dto/create-cart.input.js';
import { AddToCartInput, addToCartSchema } from '../dto/add-to-cart.input.js';
import { UpdateCartItemInput, updateCartItemSchema } from '../dto/update-cart-item.input.js';
import { CartService } from '../services/cart.service.js';

@Resolver(() => CartModel)
export class CartResolver {
  constructor(private readonly cartService: CartService) {}

  // ── Queries ──────────────────────────────────────────────────

  @Public()
  @Query(() => CartModel, { nullable: true })
  async cart(
    @Args('id', { nullable: true }) id?: string,
    @Args('token', { nullable: true }) token?: string,
  ): Promise<CartModel | null> {
    const result = await this.cartService.findByIdOrToken(id, token);
    return result as CartModel | null;
  }

  // ── Mutations ────────────────────────────────────────────────

  @Public()
  @Mutation(() => CreateCartPayload)
  async createCart(
    @Args('input') input: CreateCartInput,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof CreateCartPayload> {
    const validation = createCartSchema.safeParse(input);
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

    const createData = {
      ...validation.data,
      salesChannelId: channel?.id,
    };

    const cart = await this.cartService.create(createData);
    return { cart: cart as CartModel, token: (cart as { token: string }).token };
  }

  @Public()
  @Mutation(() => AddToCartPayload)
  async addToCart(@Args('input') input: AddToCartInput): Promise<typeof AddToCartPayload> {
    const validation = addToCartSchema.safeParse(input);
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
      const cart = await this.cartService.addItem(
        validation.data.cartId,
        validation.data.variantId,
        validation.data.quantity,
      );

      if (!cart) {
        return {
          message: 'Variant not found',
          code: 'NOT_FOUND',
          entity: 'ProductVariant',
          entityId: validation.data.variantId,
        };
      }

      return { cart: cart as CartModel };
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return {
          message: error.message,
          code: 'INSUFFICIENT_STOCK',
          variantId: error.variantId,
          requested: error.requested,
          available: error.available,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => UpdateCartItemPayload)
  async updateCartItem(
    @Args('input') input: UpdateCartItemInput,
  ): Promise<typeof UpdateCartItemPayload> {
    const validation = updateCartItemSchema.safeParse(input);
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
      const cart = await this.cartService.updateItem(
        validation.data.cartId,
        validation.data.variantId,
        validation.data.quantity,
      );

      if (!cart) {
        return {
          message: 'Cart item not found',
          code: 'NOT_FOUND',
          entity: 'CartItem',
          entityId: `${validation.data.cartId}:${validation.data.variantId}`,
        };
      }

      return { cart: cart as CartModel };
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return {
          message: error.message,
          code: 'INSUFFICIENT_STOCK',
          variantId: error.variantId,
          requested: error.requested,
          available: error.available,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => RemoveCartItemPayload)
  async removeCartItem(
    @Args('cartId') cartId: string,
    @Args('variantId') variantId: string,
  ): Promise<typeof RemoveCartItemPayload> {
    const cart = await this.cartService.removeItem(cartId, variantId);

    if (!cart) {
      return {
        message: 'Cart item not found',
        code: 'NOT_FOUND',
        entity: 'CartItem',
        entityId: `${cartId}:${variantId}`,
      };
    }

    return { cart: cart as CartModel };
  }

  @Public()
  @Mutation(() => ApplyCouponPayload)
  async applyCoupon(
    @Args('cartId') cartId: string,
    @Args('code') code: string,
  ): Promise<typeof ApplyCouponPayload> {
    try {
      const cart = await this.cartService.applyCoupon(cartId, code);

      if (!cart) {
        return {
          message: 'Cart not found',
          code: 'NOT_FOUND',
          entity: 'Cart',
          entityId: cartId,
        };
      }

      return { cart: cart as CartModel };
    } catch (error) {
      if (error instanceof CouponError) {
        return {
          message: error.message,
          code: 'COUPON_ERROR',
          reason: error.reason as unknown as CouponErrorReason,
        };
      }
      throw error;
    }
  }

  @Public()
  @Mutation(() => RemoveCouponPayload)
  async removeCoupon(
    @Args('cartId') cartId: string,
    @Args('code') code: string,
  ): Promise<typeof RemoveCouponPayload> {
    const cart = await this.cartService.removeCoupon(cartId, code);

    if (!cart) {
      return {
        message: 'Cart not found',
        code: 'NOT_FOUND',
        entity: 'Cart',
        entityId: cartId,
      };
    }

    return { cart: cart as CartModel };
  }

  @Public()
  @Mutation(() => ClearCartPayload)
  async clearCart(@Args('cartId') cartId: string): Promise<typeof ClearCartPayload> {
    const result = await this.cartService.clear(cartId);

    if (!result) {
      return {
        message: 'Cart not found',
        code: 'NOT_FOUND',
        entity: 'Cart',
        entityId: cartId,
      };
    }

    return { success: true };
  }

  // ── Field Resolvers (CartModel) ──────────────────────────────

  @ResolveField(() => Int)
  async subtotal(@Parent() cart: CartModel): Promise<number> {
    const totals = await this.cartService.getCartTotals(cart.id);
    return totals.subtotal;
  }

  @ResolveField(() => Int)
  async discountTotal(@Parent() cart: CartModel): Promise<number> {
    const totals = await this.cartService.getCartTotals(cart.id);
    return totals.discountTotal;
  }

  @ResolveField(() => Int)
  async total(@Parent() cart: CartModel): Promise<number> {
    const totals = await this.cartService.getCartTotals(cart.id);
    return totals.total;
  }

  @ResolveField(() => Int)
  async itemCount(@Parent() cart: CartModel): Promise<number> {
    const totals = await this.cartService.getCartTotals(cart.id);
    return totals.itemCount;
  }
}

@Resolver(() => CartItemModel)
export class CartItemResolver {
  @ResolveField(() => Int)
  unitPrice(
    @Parent() parent: CartItemModel & { variant?: { prices?: { amount: number }[] } },
  ): number {
    const prices = parent.variant?.prices ?? [];
    return prices.length > 0 ? prices[0].amount : 0;
  }

  @ResolveField(() => Int)
  lineTotal(
    @Parent() parent: CartItemModel & { variant?: { prices?: { amount: number }[] } },
  ): number {
    const prices = parent.variant?.prices ?? [];
    const price = prices.length > 0 ? prices[0].amount : 0;
    return price * parent.quantity;
  }
}
