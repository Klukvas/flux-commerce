import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { OrderStatus } from '@prisma/client';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { OrderStateError } from '../../../common/errors/order-state.error.js';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { OrderModel } from '../models/order.model.js';
import { OrderConnection } from '../models/order-connection.model.js';
import '../models/order-enums.js';
import { CancelOrderPayload } from '../models/order-payloads.model.js';
import { CancelOrderInput, cancelOrderSchema } from '../dto/cancel-order.input.js';
import { ListOrdersInput } from '../dto/list-orders.input.js';
import { OrdersService } from '../services/orders.service.js';

@Resolver(() => OrderModel)
export class OrdersResolver {
  constructor(private readonly ordersService: OrdersService) {}

  // ── Queries ──────────────────────────────────────────────────

  @Query(() => OrderModel, { nullable: true })
  async order(
    @Args('id') id: string,
    @CurrentUser() user: { id: string },
  ): Promise<OrderModel | null> {
    const order = await this.ordersService.findById(id);
    if (order && (order as { customerId?: string }).customerId !== user.id) {
      return null; // Don't reveal orders belonging to other users
    }
    return order as OrderModel | null;
  }

  @Query(() => OrderConnection)
  async orders(
    @CurrentUser() user: { id: string },
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('status', { type: () => OrderStatus, nullable: true }) status?: OrderStatus,
  ): Promise<OrderConnection> {
    const clampedFirst = Math.min(first ?? 20, 100);
    const result = await this.ordersService.findByCustomer(user.id, clampedFirst, after, status);

    return {
      edges: result.orders.map((order) => ({
        node: order as unknown as OrderModel,
        cursor: encodeCursor(order.id),
      })),
      pageInfo: {
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        startCursor: result.startCursor,
        endCursor: result.endCursor,
      },
      totalCount: result.totalCount,
    };
  }

  @Roles('admin', 'superadmin')
  @Query(() => OrderConnection)
  async adminOrders(@Args('input') input: ListOrdersInput): Promise<OrderConnection> {
    const clampedFirst = Math.min(input.first ?? 20, 100);
    const result = await this.ordersService.adminList(
      clampedFirst,
      input.after,
      input.status,
      input.dateFrom,
      input.dateTo,
    );

    return {
      edges: result.orders.map((order) => ({
        node: order as unknown as OrderModel,
        cursor: encodeCursor(order.id),
      })),
      pageInfo: {
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        startCursor: result.startCursor,
        endCursor: result.endCursor,
      },
      totalCount: result.totalCount,
    };
  }

  // ── Mutations ────────────────────────────────────────────────

  @Roles('admin', 'superadmin')
  @Mutation(() => CancelOrderPayload)
  async cancelOrder(
    @Args('input') input: CancelOrderInput,
    @CurrentUser() user: { id?: string; email?: string },
  ): Promise<typeof CancelOrderPayload> {
    const validation = cancelOrderSchema.safeParse(input);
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
      const order = await this.ordersService.cancel(
        validation.data.orderId,
        validation.data.reason,
        user.email,
      );
      return { order: order as unknown as OrderModel } as typeof CancelOrderPayload;
    } catch (error) {
      if (error instanceof OrderStateError) {
        return {
          message: error.message,
          code: 'ORDER_STATE_ERROR',
          currentStatus: error.currentStatus,
          allowedTransitions: error.allowedTransitions,
        };
      }
      throw error;
    }
  }
}
