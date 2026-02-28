import { EmailAdapter } from './email.adapter';
import { AppConfigService } from '../../../common/config/config.service';

const mockSendMail = jest.fn();

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: (...args: unknown[]) => mockSendMail(...args),
  })),
}));

describe('EmailAdapter', () => {
  let adapter: EmailAdapter;
  let config: jest.Mocked<AppConfigService>;

  beforeEach(() => {
    jest.clearAllMocks();

    config = {
      get: jest.fn((key: string) => {
        const values: Record<string, unknown> = {
          SMTP_FROM: 'noreply@eflux.com',
          SMTP_HOST: 'smtp.example.com',
          SMTP_PORT: 587,
          SMTP_USER: 'user',
          SMTP_PASS: 'pass',
        };
        return values[key];
      }),
    } as unknown as jest.Mocked<AppConfigService>;

    adapter = new EmailAdapter(config);
  });

  describe('send', () => {
    it('should call sendMail with correct parameters', async () => {
      mockSendMail.mockResolvedValue({
        messageId: '<msg-123@smtp.example.com>',
        accepted: ['test@example.com'],
      });

      const result = await adapter.send({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
      });

      expect(mockSendMail).toHaveBeenCalledWith({
        from: 'noreply@eflux.com',
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Hello</p>',
      });
      expect(result.messageId).toBe('<msg-123@smtp.example.com>');
      expect(result.accepted).toBe(true);
    });

    it('should use custom from address when provided', async () => {
      mockSendMail.mockResolvedValue({
        messageId: '<msg-456@smtp.example.com>',
        accepted: ['test@example.com'],
      });

      await adapter.send({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Hi</p>',
        from: 'custom@eflux.com',
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'custom@eflux.com' }),
      );
    });

    it('should return accepted false when no recipients accepted', async () => {
      mockSendMail.mockResolvedValue({
        messageId: '<msg-789@smtp.example.com>',
        accepted: [],
      });

      const result = await adapter.send({
        to: 'bounce@example.com',
        subject: 'Test',
        html: '<p>Hi</p>',
      });

      expect(result.accepted).toBe(false);
    });

    it('should propagate sendMail errors', async () => {
      mockSendMail.mockRejectedValue(new Error('SMTP connection failed'));

      await expect(
        adapter.send({
          to: 'test@example.com',
          subject: 'Test',
          html: '<p>Hi</p>',
        }),
      ).rejects.toThrow('SMTP connection failed');
    });
  });
});
