import { NotificationService } from './notification.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { TemplateRendererService } from './template-renderer.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let prisma: jest.Mocked<PrismaService>;
  let templateRenderer: jest.Mocked<TemplateRendererService>;
  let emailQueue: { add: jest.Mock };

  const mockTemplate = {
    id: 'tpl-1',
    slug: 'order-confirmation',
    channel: 'EMAIL',
    locale: 'en',
    subjectTemplate: 'Order {{orderNumber}} confirmed',
    bodyTemplate: '<p>Order {{orderNumber}} placed</p>',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockMessage = {
    id: 'msg-1',
    templateId: 'tpl-1',
    channel: 'EMAIL',
    recipient: 'john@example.com',
    subject: 'Order ORD-001 confirmed',
    body: '<h1>Order ORD-001</h1>',
    status: 'PENDING',
    sentAt: null,
    context: { orderNumber: 'ORD-001' },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      notificationTemplate: {
        findFirst: jest.fn(),
      },
      notificationMessage: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      notificationLog: {
        create: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    templateRenderer = {
      renderSubject: jest.fn(),
      render: jest.fn(),
    } as unknown as jest.Mocked<TemplateRendererService>;

    emailQueue = {
      add: jest.fn(),
    };

    service = new NotificationService(prisma, templateRenderer, emailQueue as any);
  });

  describe('sendEmail', () => {
    it('should find template, render, create message row, create QUEUED log, and enqueue job', async () => {
      (prisma.notificationTemplate.findFirst as jest.Mock).mockResolvedValue(mockTemplate);
      (templateRenderer.renderSubject as jest.Mock).mockReturnValue('Order ORD-001 confirmed');
      (templateRenderer.render as jest.Mock).mockReturnValue('<h1>Order ORD-001</h1>');
      (prisma.notificationMessage.create as jest.Mock).mockResolvedValue(mockMessage);
      (prisma.notificationLog.create as jest.Mock).mockResolvedValue({});

      const result = await service.sendEmail({
        recipient: 'john@example.com',
        templateSlug: 'order-confirmation',
        context: { orderNumber: 'ORD-001' },
      });

      expect(prisma.notificationTemplate.findFirst).toHaveBeenCalledWith({
        where: {
          slug: 'order-confirmation',
          channel: 'EMAIL',
          locale: 'en',
          isActive: true,
        },
      });

      expect(templateRenderer.renderSubject).toHaveBeenCalledWith(
        'Order {{orderNumber}} confirmed',
        { orderNumber: 'ORD-001' },
      );

      expect(templateRenderer.render).toHaveBeenCalledWith('order-confirmation', {
        orderNumber: 'ORD-001',
      });

      expect(prisma.notificationMessage.create).toHaveBeenCalledWith({
        data: {
          templateId: 'tpl-1',
          channel: 'EMAIL',
          recipient: 'john@example.com',
          subject: 'Order ORD-001 confirmed',
          body: '<h1>Order ORD-001</h1>',
          status: 'PENDING',
          context: { orderNumber: 'ORD-001' },
        },
      });

      expect(prisma.notificationLog.create).toHaveBeenCalledWith({
        data: {
          notificationMessageId: 'msg-1',
          event: 'QUEUED',
        },
      });

      expect(emailQueue.add).toHaveBeenCalledWith('send-email', { messageId: 'msg-1' });

      expect(result).toEqual(mockMessage);
    });

    it('should use templateSlug as subject when template has no subjectTemplate', async () => {
      (prisma.notificationTemplate.findFirst as jest.Mock).mockResolvedValue({
        ...mockTemplate,
        subjectTemplate: null,
      });
      (templateRenderer.render as jest.Mock).mockReturnValue('<p>body</p>');
      (prisma.notificationMessage.create as jest.Mock).mockResolvedValue(mockMessage);
      (prisma.notificationLog.create as jest.Mock).mockResolvedValue({});

      await service.sendEmail({
        recipient: 'john@example.com',
        templateSlug: 'order-confirmation',
        context: {},
      });

      expect(templateRenderer.renderSubject).not.toHaveBeenCalled();
      expect(prisma.notificationMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          subject: 'order-confirmation',
        }),
      });
    });

    it('should fall back to database body when file template not found', async () => {
      (prisma.notificationTemplate.findFirst as jest.Mock).mockResolvedValue(mockTemplate);
      (templateRenderer.renderSubject as jest.Mock).mockReturnValue('Subject');
      (templateRenderer.render as jest.Mock).mockImplementation(() => {
        throw new Error('Template not found');
      });
      (prisma.notificationMessage.create as jest.Mock).mockResolvedValue(mockMessage);
      (prisma.notificationLog.create as jest.Mock).mockResolvedValue({});

      await service.sendEmail({
        recipient: 'john@example.com',
        templateSlug: 'order-confirmation',
        context: { orderNumber: 'ORD-001' },
      });

      expect(prisma.notificationMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          body: '<p>Order {{orderNumber}} placed</p>',
        }),
      });
    });
  });

  describe('findById', () => {
    it('should return message with logs', async () => {
      const messageWithLogs = { ...mockMessage, logs: [] };
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue(messageWithLogs);

      const result = await service.findById('msg-1');

      expect(prisma.notificationMessage.findUnique).toHaveBeenCalledWith({
        where: { id: 'msg-1' },
        include: { logs: { orderBy: { createdAt: 'desc' } } },
      });
      expect(result).toEqual(messageWithLogs);
    });

    it('should return null when message not found', async () => {
      (prisma.notificationMessage.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.findById('missing-id');

      expect(result).toBeNull();
    });
  });

  describe('list', () => {
    it('should return messages with default parameters', async () => {
      const messages = [mockMessage];
      (prisma.notificationMessage.findMany as jest.Mock).mockResolvedValue(messages);

      const result = await service.list();

      expect(prisma.notificationMessage.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { logs: { orderBy: { createdAt: 'desc' } } },
      });
      expect(result).toEqual(messages);
    });

    it('should filter by channel and status', async () => {
      (prisma.notificationMessage.findMany as jest.Mock).mockResolvedValue([]);

      await service.list(10, 'EMAIL', 'SENT');

      expect(prisma.notificationMessage.findMany).toHaveBeenCalledWith({
        where: { channel: 'EMAIL', status: 'SENT' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { logs: { orderBy: { createdAt: 'desc' } } },
      });
    });

    it('should cap the limit at 100', async () => {
      (prisma.notificationMessage.findMany as jest.Mock).mockResolvedValue([]);

      await service.list(200);

      expect(prisma.notificationMessage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });
  });
});
