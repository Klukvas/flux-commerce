import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EVENT_TYPES } from '../../events/constants/event-types.js';
import { NotificationService } from './notification.service.js';

interface DomainEvent {
  readonly id: string;
  readonly type: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly payload: Record<string, unknown>;
  readonly occurredAt: Date;
}

@Injectable()
export class NotificationEventListener {
  private readonly logger = new Logger(NotificationEventListener.name);

  constructor(private readonly notificationService: NotificationService) {}

  @OnEvent(EVENT_TYPES.ORDER_PLACED)
  async onOrderPlaced(event: DomainEvent): Promise<void> {
    const { email, orderNumber, grandTotal, currencyCode } = event.payload;

    if (!email || typeof email !== 'string') {
      this.logger.warn(`order.placed event missing email: ${event.id}`);
      return;
    }

    await this.notificationService.sendEmail({
      recipient: email,
      templateSlug: 'order-confirmation',
      context: {
        orderNumber,
        grandTotal,
        currencyCode,
        orderId: event.aggregateId,
      },
    });

    this.logger.debug(`Queued order confirmation email for ${email}`);
  }

  @OnEvent('customer.registered')
  async onCustomerRegistered(event: DomainEvent): Promise<void> {
    const { email, firstName } = event.payload;

    if (!email || typeof email !== 'string') {
      this.logger.warn(`customer.registered event missing email: ${event.id}`);
      return;
    }

    await this.notificationService.sendEmail({
      recipient: email,
      templateSlug: 'welcome',
      context: {
        firstName: firstName ?? 'Customer',
        storeName: 'EFluxCom',
      },
    });

    this.logger.debug(`Queued welcome email for ${email}`);
  }

  @OnEvent('password.reset.requested')
  async onPasswordResetRequested(event: DomainEvent): Promise<void> {
    const { email, resetLink, expiresInMinutes } = event.payload;

    if (!email || typeof email !== 'string') {
      this.logger.warn(`password.reset.requested event missing email: ${event.id}`);
      return;
    }

    await this.notificationService.sendEmail({
      recipient: email,
      templateSlug: 'password-reset',
      context: {
        resetLink,
        expiresInMinutes: expiresInMinutes ?? 60,
      },
    });

    this.logger.debug(`Queued password reset email for ${email}`);
  }
}
