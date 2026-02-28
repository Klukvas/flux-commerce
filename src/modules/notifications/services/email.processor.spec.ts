import { EmailProcessor } from './email.processor';
import { PrismaService } from '../../../common/database/prisma.service';
import type { NotificationChannelAdapter } from '../types/notification-channel.interface';

describe('EmailProcessor', () => {
  let processor: EmailProcessor;
  let prisma: jest.Mocked<PrismaService>;
  let adapter: jest.Mocked<NotificationChannelAdapter>;

  const mockMessage = {
    id: 'msg-1',
    templateId: 'tpl-1',
    channel: 'EMAIL',
    recipient: 'john@example.com',
    subject: 'Order confirmed',
    body: '<p>Your order is confirmed</p>',
    status: 'PENDING',
    sentAt: null,
    context: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      notificationMessage: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      notificationLog: {
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    adapter = {
      channelType: 'EMAIL',
      send: jest.fn(),
    } as unknown as jest.Mocked<NotificationChannelAdapter>;

    processor = new EmailProcessor(prisma, adapter);
  });

  describe('process', () => {
    it('should load message, send via adapter, update status to SENT, and create SENT log', async () => {
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue(mockMessage);
      (adapter.send as jest.Mock).mockResolvedValue({
        messageId: '<msg-abc@smtp.example.com>',
        accepted: true,
      });
      (prisma.notificationMessage.update as jest.Mock).mockResolvedValue({
        ...mockMessage,
        status: 'SENT',
      });
      (prisma.notificationLog.create as jest.Mock).mockResolvedValue({});

      await processor.process({ data: { messageId: 'msg-1' } } as any);

      expect(prisma.notificationMessage.findUnique).toHaveBeenCalledWith({
        where: { id: 'msg-1' },
      });

      expect(adapter.send).toHaveBeenCalledWith({
        to: 'john@example.com',
        subject: 'Order confirmed',
        html: '<p>Your order is confirmed</p>',
      });

      expect(prisma.notificationMessage.update).toHaveBeenCalledWith({
        where: { id: 'msg-1' },
        data: {
          status: 'SENT',
          sentAt: expect.any(Date),
        },
      });

      expect(prisma.notificationLog.create).toHaveBeenCalledWith({
        data: {
          notificationMessageId: 'msg-1',
          event: 'SENT',
          providerResponse: {
            messageId: '<msg-abc@smtp.example.com>',
            accepted: true,
          },
        },
      });
    });

    it('should do nothing when message is not found', async () => {
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue(null);

      await processor.process({ data: { messageId: 'missing' } } as any);

      expect(adapter.send).not.toHaveBeenCalled();
      expect(prisma.notificationMessage.update).not.toHaveBeenCalled();
    });

    it('should skip already processed messages', async () => {
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue({
        ...mockMessage,
        status: 'SENT',
      });

      await processor.process({ data: { messageId: 'msg-1' } } as any);

      expect(adapter.send).not.toHaveBeenCalled();
    });

    it('should update status to FAILED and create FAILED log on send error', async () => {
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue(mockMessage);
      (adapter.send as jest.Mock).mockRejectedValue(new Error('SMTP timeout'));
      (prisma.notificationMessage.update as jest.Mock).mockResolvedValue({
        ...mockMessage,
        status: 'FAILED',
      });
      (prisma.notificationLog.create as jest.Mock).mockResolvedValue({});

      await expect(
        processor.process({ data: { messageId: 'msg-1' } } as any),
      ).rejects.toThrow('SMTP timeout');

      expect(prisma.notificationMessage.update).toHaveBeenCalledWith({
        where: { id: 'msg-1' },
        data: { status: 'FAILED' },
      });

      expect(prisma.notificationLog.create).toHaveBeenCalledWith({
        data: {
          notificationMessageId: 'msg-1',
          event: 'FAILED',
          errorMessage: 'SMTP timeout',
        },
      });
    });
  });
});
