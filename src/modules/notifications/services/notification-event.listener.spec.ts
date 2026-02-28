import { NotificationEventListener } from './notification-event.listener';
import { NotificationService } from './notification.service';

describe('NotificationEventListener', () => {
  let listener: NotificationEventListener;
  let notificationService: jest.Mocked<NotificationService>;

  const baseDomainEvent = {
    id: 'event-1',
    type: 'order.placed',
    aggregateType: 'order',
    aggregateId: 'order-1',
    occurredAt: new Date('2026-02-28T10:00:00Z'),
  };

  beforeEach(() => {
    notificationService = {
      sendEmail: jest.fn().mockResolvedValue({ id: 'msg-1' }),
    } as unknown as jest.Mocked<NotificationService>;

    listener = new NotificationEventListener(notificationService);
  });

  describe('onOrderPlaced', () => {
    it('should call notificationService.sendEmail with correct params', async () => {
      const event = {
        ...baseDomainEvent,
        payload: {
          email: 'john@example.com',
          orderNumber: 'ORD-001',
          grandTotal: 11300,
          currencyCode: 'USD',
        },
      };

      await listener.onOrderPlaced(event);

      expect(notificationService.sendEmail).toHaveBeenCalledWith({
        recipient: 'john@example.com',
        templateSlug: 'order-confirmation',
        context: {
          orderNumber: 'ORD-001',
          grandTotal: 11300,
          currencyCode: 'USD',
          orderId: 'order-1',
        },
      });
    });

    it('should skip when email is missing', async () => {
      const event = {
        ...baseDomainEvent,
        payload: {
          orderNumber: 'ORD-001',
          grandTotal: 11300,
        },
      };

      await listener.onOrderPlaced(event);

      expect(notificationService.sendEmail).not.toHaveBeenCalled();
    });

    it('should skip when email is not a string', async () => {
      const event = {
        ...baseDomainEvent,
        payload: {
          email: 12345,
          orderNumber: 'ORD-001',
        },
      };

      await listener.onOrderPlaced(event);

      expect(notificationService.sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('onCustomerRegistered', () => {
    it('should call sendEmail with welcome template', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'customer.registered',
        aggregateType: 'customer',
        aggregateId: 'cust-1',
        payload: {
          email: 'jane@example.com',
          firstName: 'Jane',
        },
      };

      await listener.onCustomerRegistered(event);

      expect(notificationService.sendEmail).toHaveBeenCalledWith({
        recipient: 'jane@example.com',
        templateSlug: 'welcome',
        context: {
          firstName: 'Jane',
          storeName: 'EFluxCom',
        },
      });
    });

    it('should use default firstName when not provided', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'customer.registered',
        aggregateType: 'customer',
        aggregateId: 'cust-1',
        payload: {
          email: 'noname@example.com',
        },
      };

      await listener.onCustomerRegistered(event);

      expect(notificationService.sendEmail).toHaveBeenCalledWith({
        recipient: 'noname@example.com',
        templateSlug: 'welcome',
        context: {
          firstName: 'Customer',
          storeName: 'EFluxCom',
        },
      });
    });

    it('should skip when email is missing', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'customer.registered',
        payload: { firstName: 'Jane' },
      };

      await listener.onCustomerRegistered(event);

      expect(notificationService.sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('onPasswordResetRequested', () => {
    it('should call sendEmail with password-reset template', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'password.reset.requested',
        aggregateType: 'user',
        aggregateId: 'user-1',
        payload: {
          email: 'user@example.com',
          resetLink: 'https://eflux.com/reset/abc123',
          expiresInMinutes: 30,
        },
      };

      await listener.onPasswordResetRequested(event);

      expect(notificationService.sendEmail).toHaveBeenCalledWith({
        recipient: 'user@example.com',
        templateSlug: 'password-reset',
        context: {
          resetLink: 'https://eflux.com/reset/abc123',
          expiresInMinutes: 30,
        },
      });
    });

    it('should default expiresInMinutes to 60 when not provided', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'password.reset.requested',
        payload: {
          email: 'user@example.com',
          resetLink: 'https://eflux.com/reset/def456',
        },
      };

      await listener.onPasswordResetRequested(event);

      expect(notificationService.sendEmail).toHaveBeenCalledWith({
        recipient: 'user@example.com',
        templateSlug: 'password-reset',
        context: {
          resetLink: 'https://eflux.com/reset/def456',
          expiresInMinutes: 60,
        },
      });
    });

    it('should skip when email is missing', async () => {
      const event = {
        ...baseDomainEvent,
        type: 'password.reset.requested',
        payload: {
          resetLink: 'https://eflux.com/reset/ghi789',
        },
      };

      await listener.onPasswordResetRequested(event);

      expect(notificationService.sendEmail).not.toHaveBeenCalled();
    });
  });
});
