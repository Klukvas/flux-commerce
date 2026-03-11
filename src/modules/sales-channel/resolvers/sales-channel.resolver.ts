import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { ForbiddenException } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { SkipChannel } from '../../../common/decorators/skip-channel.decorator.js';
import { ValidationError } from '../../../common/errors/validation.error.js';
import { NotFoundError } from '../../../common/errors/not-found.error.js';
import { SalesChannelError } from '../../../common/errors/sales-channel.error.js';
import { SalesChannelService } from '../services/sales-channel.service.js';
import { SalesChannelModel } from '../models/sales-channel.model.js';
import {
  CreateSalesChannelPayload,
  UpdateSalesChannelPayload,
  DeleteSalesChannelPayload,
  CreateApiKeyPayload,
  RevokeApiKeyPayload,
  AssignChannelPayload,
} from '../models/sales-channel-payloads.model.js';
import {
  AssignProductsToChannelInput,
  AssignCategoriesToChannelInput,
  AssignCollectionsToChannelInput,
  AssignShippingMethodsToChannelInput,
  assignIdsSchema,
} from '../dto/assign-channel.input.js';
import {
  CreateSalesChannelInput,
  createSalesChannelSchema,
} from '../dto/create-sales-channel.input.js';
import {
  UpdateSalesChannelInput,
  updateSalesChannelSchema,
} from '../dto/update-sales-channel.input.js';

@Resolver(() => SalesChannelModel)
@SkipChannel()
@Roles('admin', 'superadmin')
export class SalesChannelResolver {
  constructor(private readonly service: SalesChannelService) {}

  @Query(() => [SalesChannelModel])
  async salesChannels(
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<SalesChannelModel[]> {
    // Seller sees only their own channel
    if (user?.salesChannelId) {
      const channel = await this.service.findById(user.salesChannelId);
      return channel ? [channel as unknown as SalesChannelModel] : [];
    }
    const channels = await this.service.findAll();
    return channels as unknown as SalesChannelModel[];
  }

  @Query(() => SalesChannelModel, { nullable: true })
  async salesChannel(
    @Args('id') id: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<SalesChannelModel | null> {
    // Seller can only view their own channel
    if (user?.salesChannelId && user.salesChannelId !== id) {
      return null;
    }
    const channel = await this.service.findById(id);
    return channel as unknown as SalesChannelModel | null;
  }

  @Roles('superadmin')
  @Mutation(() => CreateSalesChannelPayload)
  async createSalesChannel(
    @Args('input') input: CreateSalesChannelInput,
  ): Promise<typeof CreateSalesChannelPayload> {
    const validation = createSalesChannelSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      };
    }

    try {
      const salesChannel = await this.service.create(validation.data);
      return { salesChannel: salesChannel as unknown as SalesChannelModel };
    } catch (error) {
      if (error instanceof ValidationError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: error.fields.map((f) => ({ field: f.field, message: f.message })),
        };
      }
      throw error;
    }
  }

  @Roles('superadmin')
  @Mutation(() => UpdateSalesChannelPayload)
  async updateSalesChannel(
    @Args('input') input: UpdateSalesChannelInput,
  ): Promise<typeof UpdateSalesChannelPayload> {
    const validation = updateSalesChannelSchema.safeParse(input);
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      };
    }

    try {
      const { id, ...data } = validation.data;
      const salesChannel = await this.service.update(id, data);
      return { salesChannel: salesChannel as unknown as SalesChannelModel };
    } catch (error) {
      if (error instanceof ValidationError) {
        return {
          message: error.message,
          code: 'VALIDATION_ERROR',
          fields: error.fields.map((f) => ({ field: f.field, message: f.message })),
        };
      }
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'SalesChannel',
          entityId: input.id,
        };
      }
      throw error;
    }
  }

  @Roles('superadmin')
  @Mutation(() => DeleteSalesChannelPayload)
  async deleteSalesChannel(@Args('id') id: string): Promise<typeof DeleteSalesChannelPayload> {
    try {
      const salesChannel = await this.service.delete(id);
      return { salesChannel: salesChannel as unknown as SalesChannelModel };
    } catch (error) {
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'SalesChannel',
          entityId: id,
        };
      }
      throw error;
    }
  }

  @Mutation(() => CreateApiKeyPayload)
  async createSalesChannelApiKey(
    @Args('channelId') channelId: string,
    @Args('label', { nullable: true }) label?: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof CreateApiKeyPayload> {
    this.assertChannelAccess(user, channelId);
    try {
      const { apiKey, rawKey } = await this.service.createApiKey(channelId, label);
      return { result: { apiKey, rawKey } };
    } catch (error) {
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'SalesChannel',
          entityId: channelId,
        };
      }
      throw error;
    }
  }

  @Mutation(() => RevokeApiKeyPayload)
  async revokeSalesChannelApiKey(
    @Args('keyId') keyId: string,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof RevokeApiKeyPayload> {
    // Seller admin can only revoke keys from their own channel — validated in service
    if (user?.salesChannelId) {
      const key = await this.service.findApiKeyById(keyId);
      if (key && key.salesChannelId !== user.salesChannelId) {
        throw new ForbiddenException('Access denied: you can only manage your own channel');
      }
    }
    try {
      const apiKey = await this.service.revokeApiKey(keyId);
      return { apiKey };
    } catch (error) {
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'SalesChannelApiKey',
          entityId: keyId,
        };
      }
      if (error instanceof SalesChannelError) {
        return {
          message: error.message,
          code: 'SALES_CHANNEL_ERROR',
        };
      }
      throw error;
    }
  }

  // ── Channel Assignment Mutations ──────────────────────────

  @Mutation(() => AssignChannelPayload)
  async assignProductsToChannel(
    @Args('input') input: AssignProductsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.productIds, (cid, ids) =>
      this.service.assignProductsToChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async removeProductsFromChannel(
    @Args('input') input: AssignProductsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.productIds, (cid, ids) =>
      this.service.removeProductsFromChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async assignCategoriesToChannel(
    @Args('input') input: AssignCategoriesToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.categoryIds, (cid, ids) =>
      this.service.assignCategoriesToChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async removeCategoriesFromChannel(
    @Args('input') input: AssignCategoriesToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.categoryIds, (cid, ids) =>
      this.service.removeCategoriesFromChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async assignCollectionsToChannel(
    @Args('input') input: AssignCollectionsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.collectionIds, (cid, ids) =>
      this.service.assignCollectionsToChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async removeCollectionsFromChannel(
    @Args('input') input: AssignCollectionsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.collectionIds, (cid, ids) =>
      this.service.removeCollectionsFromChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async assignShippingMethodsToChannel(
    @Args('input') input: AssignShippingMethodsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.methodIds, (cid, ids) =>
      this.service.assignShippingMethodsToChannel(cid, ids),
    );
  }

  @Mutation(() => AssignChannelPayload)
  async removeShippingMethodsFromChannel(
    @Args('input') input: AssignShippingMethodsToChannelInput,
    @CurrentUser() user?: { salesChannelId?: string | null },
  ): Promise<typeof AssignChannelPayload> {
    this.assertChannelAccess(user, input.channelId);
    return this.handleAssignment(input.channelId, input.methodIds, (cid, ids) =>
      this.service.removeShippingMethodsFromChannel(cid, ids),
    );
  }

  /** Seller can only assign/remove from their own channel */
  private assertChannelAccess(
    user?: { salesChannelId?: string | null },
    targetChannelId?: string,
  ): void {
    if (user?.salesChannelId && user.salesChannelId !== targetChannelId) {
      throw new ForbiddenException('Access denied: you can only manage your own channel');
    }
  }

  private async handleAssignment(
    channelId: string,
    ids: readonly string[],
    fn: (channelId: string, ids: readonly string[]) => Promise<number>,
  ): Promise<typeof AssignChannelPayload> {
    const validation = assignIdsSchema.safeParse({ channelId, ids });
    if (!validation.success) {
      return {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        fields: validation.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      };
    }

    try {
      const assignedCount = await fn(channelId, ids);
      return { assignedCount };
    } catch (error) {
      if (error instanceof NotFoundError) {
        return {
          message: error.message,
          code: 'NOT_FOUND',
          entity: 'SalesChannel',
          entityId: channelId,
        };
      }
      throw error;
    }
  }
}
