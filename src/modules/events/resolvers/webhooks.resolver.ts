import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { WebhookSubscriptionModel } from '../models/webhook-subscription.model.js';
import { WebhookDeliveryModel } from '../models/webhook-delivery.model.js';
import {
  CreateWebhookSubscriptionPayload,
  UpdateWebhookSubscriptionPayload,
  DeleteWebhookSubscriptionPayload,
  RotateWebhookSecretPayload,
} from '../models/events-payloads.model.js';
import {
  CreateWebhookSubscriptionGqlInput,
  createWebhookSubscriptionSchema,
} from '../dto/create-webhook-subscription.input.js';
import {
  UpdateWebhookSubscriptionGqlInput,
  updateWebhookSubscriptionSchema,
} from '../dto/update-webhook-subscription.input.js';
import { WebhookSubscriptionService } from '../services/webhook-subscription.service.js';
import { WebhookDeliveryService } from '../services/webhook-delivery.service.js';

@Resolver(() => WebhookSubscriptionModel)
export class WebhooksResolver {
  constructor(
    private readonly subscriptionService: WebhookSubscriptionService,
    private readonly deliveryService: WebhookDeliveryService,
  ) {}

  @Roles('admin', 'superadmin')
  @Query(() => [WebhookSubscriptionModel])
  async webhookSubscriptions(): Promise<WebhookSubscriptionModel[]> {
    const subscriptions = await this.subscriptionService.findAll();
    return subscriptions as unknown as WebhookSubscriptionModel[];
  }

  @Roles('admin', 'superadmin')
  @Query(() => WebhookSubscriptionModel, { nullable: true })
  async webhookSubscription(
    @Args('id') id: string,
  ): Promise<WebhookSubscriptionModel | null> {
    const subscription = await this.subscriptionService.findById(id);
    return subscription as unknown as WebhookSubscriptionModel | null;
  }

  @Roles('admin', 'superadmin')
  @Query(() => [WebhookDeliveryModel])
  async webhookDeliveries(
    @Args('subscriptionId') subscriptionId: string,
  ): Promise<WebhookDeliveryModel[]> {
    const deliveries = await this.deliveryService.findBySubscriptionId(subscriptionId);
    return deliveries as unknown as WebhookDeliveryModel[];
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => CreateWebhookSubscriptionPayload)
  async createWebhookSubscription(
    @Args('input') input: CreateWebhookSubscriptionGqlInput,
  ): Promise<typeof CreateWebhookSubscriptionPayload> {
    const validation = createWebhookSubscriptionSchema.safeParse(input);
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

    const result = await this.subscriptionService.create(validation.data);
    return {
      subscription: result.subscription as unknown as WebhookSubscriptionModel,
      secret: result.secret,
    };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => UpdateWebhookSubscriptionPayload)
  async updateWebhookSubscription(
    @Args('input') input: UpdateWebhookSubscriptionGqlInput,
  ): Promise<typeof UpdateWebhookSubscriptionPayload> {
    const validation = updateWebhookSubscriptionSchema.safeParse(input);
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

    const existing = await this.subscriptionService.findById(validation.data.id);
    if (!existing) {
      return {
        message: 'Webhook subscription not found',
        code: 'NOT_FOUND',
        entity: 'WebhookSubscription',
        entityId: validation.data.id,
      };
    }

    const { id, ...updateData } = validation.data;
    const subscription = await this.subscriptionService.update(id, updateData);
    return { subscription: subscription as unknown as WebhookSubscriptionModel };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => DeleteWebhookSubscriptionPayload)
  async deleteWebhookSubscription(
    @Args('id') id: string,
  ): Promise<typeof DeleteWebhookSubscriptionPayload> {
    const existing = await this.subscriptionService.findById(id);
    if (!existing) {
      return {
        message: 'Webhook subscription not found',
        code: 'NOT_FOUND',
        entity: 'WebhookSubscription',
        entityId: id,
      };
    }

    await this.subscriptionService.delete(id);
    return { deleted: true };
  }

  @Roles('admin', 'superadmin')
  @Mutation(() => RotateWebhookSecretPayload)
  async rotateWebhookSecret(
    @Args('id') id: string,
  ): Promise<typeof RotateWebhookSecretPayload> {
    const existing = await this.subscriptionService.findById(id);
    if (!existing) {
      return {
        message: 'Webhook subscription not found',
        code: 'NOT_FOUND',
        entity: 'WebhookSubscription',
        entityId: id,
      };
    }

    const result = await this.subscriptionService.rotateSecret(id);
    return {
      subscription: result.subscription as unknown as WebhookSubscriptionModel,
      secret: result.secret,
    };
  }
}
