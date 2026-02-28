import { NotificationsResolver } from './notifications.resolver';
import { NotificationService } from '../services/notification.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('NotificationsResolver', () => {
  let resolver: NotificationsResolver;
  let notificationService: jest.Mocked<NotificationService>;
  let prisma: jest.Mocked<PrismaService>;

  const mockMessage = {
    id: 'msg-1',
    channel: 'EMAIL',
    recipient: 'user@example.com',
    subject: 'Welcome',
    body: '<p>Hello</p>',
    status: 'SENT',
    sentAt: new Date(),
    createdAt: new Date(),
  };

  const mockTemplate = {
    id: 'tpl-1',
    slug: 'welcome-email',
    channel: 'EMAIL',
    subject: 'Welcome {{name}}',
    body: '<p>Hello {{name}}</p>',
    createdAt: new Date(),
  };

  beforeEach(() => {
    notificationService = {
      list: jest.fn(),
      findById: jest.fn(),
      sendEmail: jest.fn(),
    } as unknown as jest.Mocked<NotificationService>;

    prisma = {
      notificationTemplate: {
        findMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    resolver = new NotificationsResolver(notificationService, prisma);
  });

  // ── notificationMessages query ────────────────────────────

  describe('notificationMessages', () => {
    it('returns messages from service', async () => {
      notificationService.list.mockResolvedValue([mockMessage as never]);

      const result = await resolver.notificationMessages(20, undefined, undefined);

      expect(notificationService.list).toHaveBeenCalledWith(20, undefined, undefined);
      expect(result).toHaveLength(1);
    });

    it('passes channel and status filters', async () => {
      notificationService.list.mockResolvedValue([]);

      await resolver.notificationMessages(10, 'EMAIL', 'SENT');

      expect(notificationService.list).toHaveBeenCalledWith(10, 'EMAIL', 'SENT');
    });

    it('returns empty array when no messages exist', async () => {
      notificationService.list.mockResolvedValue([]);

      const result = await resolver.notificationMessages(20, undefined, undefined);

      expect(result).toEqual([]);
    });
  });

  // ── notificationMessage query ─────────────────────────────

  describe('notificationMessage', () => {
    it('returns message by id', async () => {
      notificationService.findById.mockResolvedValue(mockMessage as never);

      const result = await resolver.notificationMessage('msg-1');

      expect(notificationService.findById).toHaveBeenCalledWith('msg-1');
      expect(result).toEqual(mockMessage);
    });

    it('returns null when message not found', async () => {
      notificationService.findById.mockResolvedValue(null);

      const result = await resolver.notificationMessage('missing');

      expect(result).toBeNull();
    });
  });

  // ── notificationTemplates query ───────────────────────────

  describe('notificationTemplates', () => {
    it('returns templates from prisma', async () => {
      (prisma.notificationTemplate.findMany as jest.Mock).mockResolvedValue([mockTemplate]);

      const result = await resolver.notificationTemplates();

      expect(prisma.notificationTemplate.findMany).toHaveBeenCalledWith({
        orderBy: { slug: 'asc' },
      });
      expect(result).toHaveLength(1);
    });

    it('returns empty array when no templates exist', async () => {
      (prisma.notificationTemplate.findMany as jest.Mock).mockResolvedValue([]);

      const result = await resolver.notificationTemplates();

      expect(result).toEqual([]);
    });
  });
});
