import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { WebhookSubscription } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { CryptoService } from '../../../common/crypto/crypto.service.js';

export interface CreateWebhookSubscriptionData {
  readonly url: string;
  readonly eventTypes: readonly string[];
  readonly description?: string;
  readonly headers?: Record<string, string>;
}

export interface UpdateWebhookSubscriptionData {
  readonly url?: string;
  readonly eventTypes?: readonly string[];
  readonly description?: string;
  readonly headers?: Record<string, string>;
  readonly isActive?: boolean;
}

export interface WebhookSubscriptionWithSecret {
  readonly subscription: WebhookSubscription;
  readonly secret: string;
}

@Injectable()
export class WebhookSubscriptionService {
  private readonly logger = new Logger(WebhookSubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async create(data: CreateWebhookSubscriptionData): Promise<WebhookSubscriptionWithSecret> {
    const secret = randomBytes(32).toString('hex');
    const secretEncrypted = new Uint8Array(this.crypto.encrypt(secret));

    const subscription = await this.prisma.webhookSubscription.create({
      data: {
        url: data.url,
        eventTypes: [...data.eventTypes],
        secretEncrypted,
        description: data.description,
        headers: data.headers ?? undefined,
      },
    });

    this.logger.log(`Created webhook subscription ${subscription.id} for ${data.url}`);
    return { subscription, secret };
  }

  async update(id: string, data: UpdateWebhookSubscriptionData): Promise<WebhookSubscription> {
    return this.prisma.webhookSubscription.update({
      where: { id },
      data: {
        ...(data.url !== undefined ? { url: data.url } : {}),
        ...(data.eventTypes !== undefined ? { eventTypes: [...data.eventTypes] } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.headers !== undefined ? { headers: data.headers } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });
  }

  async delete(id: string): Promise<WebhookSubscription> {
    return this.prisma.webhookSubscription.delete({ where: { id } });
  }

  async rotateSecret(id: string): Promise<WebhookSubscriptionWithSecret> {
    const secret = randomBytes(32).toString('hex');
    const secretEncrypted = new Uint8Array(this.crypto.encrypt(secret));

    const subscription = await this.prisma.webhookSubscription.update({
      where: { id },
      data: { secretEncrypted },
    });

    this.logger.log(`Rotated secret for webhook subscription ${id}`);
    return { subscription, secret };
  }

  async findById(id: string): Promise<WebhookSubscription | null> {
    return this.prisma.webhookSubscription.findUnique({ where: { id } });
  }

  async findAll(): Promise<WebhookSubscription[]> {
    return this.prisma.webhookSubscription.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findActiveByEventType(eventType: string): Promise<WebhookSubscription[]> {
    return this.prisma.webhookSubscription.findMany({
      where: {
        isActive: true,
        eventTypes: { has: eventType },
      },
    });
  }

  decryptSecret(subscription: WebhookSubscription): string {
    return this.crypto.decrypt(Buffer.from(subscription.secretEncrypted));
  }
}
