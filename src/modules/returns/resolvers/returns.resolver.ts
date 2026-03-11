import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { ReturnRequestStatus } from '@prisma/client';
import { z } from 'zod';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { CurrentChannel } from '../../../common/decorators/current-channel.decorator.js';
import type { CachedChannelData } from '../../../common/graphql/gql-context.type.js';
import { getEffectiveChannelId } from '../../../common/utils/channel-scope.js';
import { ReturnStateError } from '../../../common/errors/return-state.error.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { PaymentError } from '../../../common/errors/payment.error.js';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { ReturnRequestModel } from '../models/return-request.model.js';
import { ReturnRequestConnection } from '../models/return-connection.model.js';
import '../models/return-enums.js';
import {
  CreateReturnRequestPayload,
  ApproveReturnPayload,
  RejectReturnPayload,
  RecordReturnShipmentPayload,
  ReceiveReturnPayload,
  CompleteInspectionPayload,
  CancelReturnPayload,
} from '../models/return-payloads.model.js';
import {
  CreateReturnRequestInput,
  createReturnRequestSchema,
} from '../dto/create-return-request.input.js';
import { ApproveReturnInput, approveReturnSchema } from '../dto/approve-return.input.js';
import { RejectReturnInput, rejectReturnSchema } from '../dto/reject-return.input.js';
import { RecordShipmentInput, recordShipmentSchema } from '../dto/record-shipment.input.js';
import {
  CompleteInspectionInput,
  completeInspectionSchema,
} from '../dto/complete-inspection.input.js';
import { ListReturnsInput } from '../dto/list-returns.input.js';
import { ReturnsService } from '../services/returns.service.js';
import { ReturnInspectionService } from '../services/return-inspection.service.js';

const uuidSchema = z.string().uuid();

@Resolver(() => ReturnRequestModel)
export class ReturnsResolver {
  constructor(
    private readonly returnsService: ReturnsService,
    private readonly inspectionService: ReturnInspectionService,
  ) {}

  // ── Queries ──────────────────────────────────────────────────

  @Query(() => ReturnRequestModel, { nullable: true })
  async returnRequest(
    @Args('id') id: string,
    @CurrentUser() user: { id: string },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ReturnRequestModel | null> {
    const ret = await this.returnsService.findById(id, channel?.id);
    if (ret && (ret as { customerId?: string }).customerId !== user.id) {
      return null;
    }
    return ret as ReturnRequestModel | null;
  }

  @Query(() => ReturnRequestConnection)
  async returnRequests(
    @CurrentUser() user: { id: string },
    @Args('first', { type: () => Int, nullable: true, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @Args('status', { type: () => ReturnRequestStatus, nullable: true })
    status?: ReturnRequestStatus,
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ReturnRequestConnection> {
    const clampedFirst = Math.min(first ?? 20, 100);
    const result = await this.returnsService.findByCustomer(
      user.id,
      clampedFirst,
      after,
      status,
      channel?.id,
    );

    return {
      edges: result.returns.map((ret) => ({
        node: ret as unknown as ReturnRequestModel,
        cursor: encodeCursor(ret.id),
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
  @Query(() => ReturnRequestModel, { nullable: true })
  async adminReturnRequest(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ReturnRequestModel | null> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    const ret = await this.returnsService.findById(id, channelId);
    return ret as ReturnRequestModel | null;
  }

  @Roles('admin', 'superadmin')
  @Query(() => ReturnRequestConnection)
  async adminReturnRequests(
    @Args('input') input: ListReturnsInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<ReturnRequestConnection> {
    const channelId = getEffectiveChannelId(user, channel?.id);
    const clampedFirst = Math.min(input.first ?? 20, 100);
    const result = await this.returnsService.adminList(
      clampedFirst,
      input.after,
      input.status,
      input.orderId,
      input.dateFrom,
      input.dateTo,
      channelId,
    );

    return {
      edges: result.returns.map((ret) => ({
        node: ret as unknown as ReturnRequestModel,
        cursor: encodeCursor(ret.id),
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

  @Mutation(() => CreateReturnRequestPayload)
  async createReturnRequest(
    @Args('input') input: CreateReturnRequestInput,
    @CurrentUser() user: { id: string },
  ): Promise<typeof CreateReturnRequestPayload> {
    const validation = createReturnRequestSchema.safeParse(input);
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
      const returnRequest = await this.returnsService.createReturnRequest({
        ...validation.data,
        customerId: user.id,
      });
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'Order',
          entityId: validation.data.orderId,
        };
      }
      if (error instanceof ValidationError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: error.fields.map((fe) => ({
            field: fe.field,
            message: fe.message,
          })),
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ApproveReturnPayload)
  async approveReturn(
    @Args('input') input: ApproveReturnInput,
  ): Promise<typeof ApproveReturnPayload> {
    const validation = approveReturnSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Invalid return request ID',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: input.returnRequestId ?? '',
      };
    }

    try {
      const returnRequest = await this.returnsService.approve(
        validation.data.returnRequestId,
        validation.data.adminNotes,
      );
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      return this.handleStateOrNotFound(error, validation.data.returnRequestId);
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => RejectReturnPayload)
  async rejectReturn(@Args('input') input: RejectReturnInput): Promise<typeof RejectReturnPayload> {
    const validation = rejectReturnSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Invalid return request ID',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: input.returnRequestId ?? '',
      };
    }

    try {
      const returnRequest = await this.returnsService.reject(
        validation.data.returnRequestId,
        validation.data.adminNotes,
      );
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      return this.handleStateOrNotFound(error, validation.data.returnRequestId);
    }
  }

  @Mutation(() => RecordReturnShipmentPayload)
  async recordReturnShipment(
    @Args('input') input: RecordShipmentInput,
    @CurrentUser() user: { id: string },
  ): Promise<typeof RecordReturnShipmentPayload> {
    const validation = recordShipmentSchema.safeParse(input);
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
      // Verify ownership before recording shipment
      const ret = await this.returnsService.findById(validation.data.returnRequestId);
      if (!ret || (ret as { customerId?: string }).customerId !== user.id) {
        return {
          message: 'Return request not found',
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validation.data.returnRequestId,
        };
      }

      const returnRequest = await this.returnsService.recordShipment(
        validation.data.returnRequestId,
        validation.data.carrier,
        validation.data.trackingNumber,
      );
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      if (error instanceof ReturnStateError) {
        return {
          message: error.message,
          code: 'RETURN_STATE_ERROR',
          currentStatus: error.currentStatus,
          allowedTransitions: error.allowedTransitions,
        };
      }
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validation.data.returnRequestId,
        };
      }
      throw error;
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ReceiveReturnPayload)
  async receiveReturn(
    @Args('returnRequestId') returnRequestId: string,
  ): Promise<typeof ReceiveReturnPayload> {
    if (!uuidSchema.safeParse(returnRequestId).success) {
      return {
        message: 'Invalid return request ID',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    try {
      const returnRequest = await this.returnsService.receiveShipment(returnRequestId);
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      return this.handleStateOrNotFound(error, returnRequestId);
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => ReceiveReturnPayload)
  async startReturnInspection(
    @Args('returnRequestId') returnRequestId: string,
  ): Promise<typeof ReceiveReturnPayload> {
    if (!uuidSchema.safeParse(returnRequestId).success) {
      return {
        message: 'Invalid return request ID',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    try {
      const returnRequest = await this.inspectionService.startInspection(returnRequestId);
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      return this.handleStateOrNotFound(error, returnRequestId);
    }
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CompleteInspectionPayload)
  async completeReturnInspection(
    @Args('input') input: CompleteInspectionInput,
  ): Promise<typeof CompleteInspectionPayload> {
    const validation = completeInspectionSchema.safeParse(input);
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
      const returnRequest = await this.inspectionService.completeInspection(validation.data);
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      if (error instanceof ReturnStateError) {
        return {
          message: error.message,
          code: 'RETURN_STATE_ERROR',
          currentStatus: error.currentStatus,
          allowedTransitions: error.allowedTransitions,
        };
      }
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validation.data.returnRequestId,
        };
      }
      if (error instanceof PaymentError) {
        return {
          message: error.message,
          code: 'PAYMENT_ERROR',
        };
      }
      throw error;
    }
  }

  @Mutation(() => CancelReturnPayload)
  async cancelReturn(
    @Args('returnRequestId') returnRequestId: string,
    @Args('reason', { nullable: true }) reason?: string,
    @CurrentUser() user?: { id: string },
    @CurrentChannel() channel?: CachedChannelData,
  ): Promise<typeof CancelReturnPayload> {
    if (!uuidSchema.safeParse(returnRequestId).success) {
      return {
        message: 'Invalid return request ID',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    // Require authenticated user for cancellation
    if (!user) {
      return {
        message: 'Return request not found',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    // Verify ownership and channel scope
    const ret = await this.returnsService.findById(returnRequestId, channel?.id);
    if (!ret) {
      return {
        message: 'Return request not found',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    if ((ret as { customerId?: string }).customerId !== user.id) {
      return {
        message: 'Return request not found',
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId: returnRequestId,
      };
    }

    try {
      const returnRequest = await this.returnsService.cancel(returnRequestId, reason);
      return { returnRequest: returnRequest as unknown as ReturnRequestModel };
    } catch (error) {
      return this.handleStateOrNotFound(error, returnRequestId);
    }
  }

  // ── Helpers ──────────────────────────────────────────────────

  private handleStateOrNotFound(
    error: unknown,
    entityId: string,
  ):
    | { message: string; code: string; currentStatus: string; allowedTransitions: string[] }
    | { message: string; code: string; entity: string; entityId: string } {
    if (error instanceof ReturnStateError) {
      return {
        message: error.message,
        code: 'RETURN_STATE_ERROR',
        currentStatus: error.currentStatus,
        allowedTransitions: error.allowedTransitions,
      };
    }
    if (error instanceof NotFoundError) {
      return {
        message: error.message,
        code: 'NOT_FOUND',
        entity: 'ReturnRequest',
        entityId,
      };
    }
    throw error;
  }
}
