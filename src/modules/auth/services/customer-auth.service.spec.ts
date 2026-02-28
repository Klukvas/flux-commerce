import { EventEmitter2 } from '@nestjs/event-emitter';
import { CustomerAuthService, CustomerAuthError } from './customer-auth.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('CustomerAuthService', () => {
  let service: CustomerAuthService;
  let prisma: jest.Mocked<PrismaService>;
  let passwordService: jest.Mocked<PasswordService>;
  let tokenService: jest.Mocked<TokenService>;
  let events: jest.Mocked<EventEmitter2>;

  const mockCustomer = {
    id: 'cust-1',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    firstName: 'Test',
    lastName: 'User',
    phone: null,
    status: 'ACTIVE' as const,
    emailVerifiedAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      customer: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      customerSession: {
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn().mockImplementation((ops: unknown[]) => Promise.all(ops)),
    } as unknown as jest.Mocked<PrismaService>;

    passwordService = {
      hash: jest.fn().mockResolvedValue('hashed-password'),
      verify: jest.fn().mockResolvedValue(true),
    } as unknown as jest.Mocked<PasswordService>;

    tokenService = {
      generateRefreshToken: jest.fn().mockReturnValue('refresh-token'),
      hashRefreshToken: jest.fn().mockReturnValue('hashed-refresh-token'),
      signAccessToken: jest.fn().mockReturnValue('access-token'),
      createCustomerSession: jest.fn().mockResolvedValue({ id: 'session-1' }),
      rotateCustomerRefreshToken: jest.fn(),
      revokeCustomerSession: jest.fn(),
      revokeAllCustomerSessions: jest.fn(),
    } as unknown as jest.Mocked<TokenService>;

    events = {
      emit: jest.fn(),
    } as unknown as jest.Mocked<EventEmitter2>;

    service = new CustomerAuthService(prisma, passwordService, tokenService, events);
  });

  describe('register', () => {
    it('should create customer, session, and return tokens', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(null);
      (prisma.customer.create as jest.Mock).mockResolvedValue(mockCustomer);

      const result = await service.register(
        { email: 'test@example.com', password: 'password123', firstName: 'Test', lastName: 'User' },
        'Chrome',
        '127.0.0.1',
      );

      expect(result.customer).toEqual(mockCustomer);
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(passwordService.hash).toHaveBeenCalledWith('password123');
      expect(tokenService.createCustomerSession).toHaveBeenCalledWith(
        'cust-1',
        'refresh-token',
        'Chrome',
        '127.0.0.1',
      );
      expect(events.emit).toHaveBeenCalledWith('customer.registered', { customerId: 'cust-1' });
    });

    it('should throw if email already registered', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(mockCustomer);

      await expect(
        service.register(
          {
            email: 'test@example.com',
            password: 'password123',
            firstName: 'Test',
            lastName: 'User',
          },
          null,
          null,
        ),
      ).rejects.toThrow(CustomerAuthError);
    });
  });

  describe('login', () => {
    it('should validate credentials and return tokens', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(mockCustomer);

      const result = await service.login(
        { email: 'test@example.com', password: 'password123' },
        'Chrome',
        '127.0.0.1',
      );

      expect(result.customer).toEqual(mockCustomer);
      expect(result.accessToken).toBe('access-token');
      expect(passwordService.verify).toHaveBeenCalledWith('password123', 'hashed-password');
      expect(events.emit).toHaveBeenCalledWith('customer.login', { customerId: 'cust-1' });
    });

    it('should throw for wrong password', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(mockCustomer);
      passwordService.verify.mockResolvedValue(false);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong' }, null, null),
      ).rejects.toThrow(CustomerAuthError);
    });

    it('should throw for non-existent user', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'pass' }, null, null),
      ).rejects.toThrow(CustomerAuthError);
    });

    it('should throw for disabled account', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue({
        ...mockCustomer,
        status: 'DISABLED',
      });

      await expect(
        service.login({ email: 'test@example.com', password: 'pass' }, null, null),
      ).rejects.toThrow('Account is not active');
    });
  });

  describe('refreshToken', () => {
    it('should rotate refresh token and verify account status', async () => {
      tokenService.rotateCustomerRefreshToken.mockResolvedValue({
        id: 'session-2',
        customerId: 'cust-1',
        refreshToken: 'new-hash',
        deviceInfo: null,
        ipAddress: null,
        expiresAt: new Date(),
        revokedAt: null,
        createdAt: new Date(),
      });
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue(mockCustomer);

      const result = await service.refreshToken('old-token', 'Chrome', '127.0.0.1');
      expect(result).not.toBeNull();
      expect(result?.accessToken).toBe('access-token');
      expect(prisma.customer.findUnique).toHaveBeenCalledWith({ where: { id: 'cust-1' } });
    });

    it('should return null if account is disabled during refresh', async () => {
      tokenService.rotateCustomerRefreshToken.mockResolvedValue({
        id: 'session-2',
        customerId: 'cust-1',
        refreshToken: 'new-hash',
        deviceInfo: null,
        ipAddress: null,
        expiresAt: new Date(),
        revokedAt: null,
        createdAt: new Date(),
      });
      (prisma.customer.findUnique as jest.Mock).mockResolvedValue({
        ...mockCustomer,
        status: 'DISABLED',
      });

      const result = await service.refreshToken('old-token', 'Chrome', '127.0.0.1');
      expect(result).toBeNull();
      expect(tokenService.revokeAllCustomerSessions).toHaveBeenCalledWith('cust-1');
    });

    it('should return null for invalid token', async () => {
      tokenService.rotateCustomerRefreshToken.mockResolvedValue(null);

      const result = await service.refreshToken('bad-token', null, null);
      expect(result).toBeNull();
    });
  });

  describe('logout', () => {
    it('should revoke session', async () => {
      await service.logout('refresh-token');
      expect(tokenService.revokeCustomerSession).toHaveBeenCalledWith('hashed-refresh-token');
    });
  });

  describe('requestPasswordReset', () => {
    it('should create reset token and emit event for existing user', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(mockCustomer);

      await service.requestPasswordReset('test@example.com');

      expect(prisma.passwordResetToken.create).toHaveBeenCalled();
      expect(events.emit).toHaveBeenCalledWith(
        'password.reset.requested',
        expect.objectContaining({
          customerId: 'cust-1',
          email: 'test@example.com',
        }),
      );
    });

    it('should not throw for non-existent user (prevent enumeration)', async () => {
      (prisma.customer.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.requestPasswordReset('nobody@example.com')).resolves.toBeUndefined();
      expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('should update password and revoke all sessions', async () => {
      const resetToken = {
        id: 'token-1',
        customerId: 'cust-1',
        tokenHash: 'hash',
        expiresAt: new Date(Date.now() + 3_600_000),
        usedAt: null,
        createdAt: new Date(),
      };
      (prisma.passwordResetToken.findUnique as jest.Mock).mockResolvedValue(resetToken);

      const result = await service.resetPassword('raw-token', 'newPassword123');

      expect(result).toBe(true);
      expect(passwordService.hash).toHaveBeenCalledWith('newPassword123');
      expect(tokenService.revokeAllCustomerSessions).toHaveBeenCalledWith('cust-1');
    });

    it('should return false for expired token', async () => {
      (prisma.passwordResetToken.findUnique as jest.Mock).mockResolvedValue({
        id: 'token-1',
        customerId: 'cust-1',
        tokenHash: 'hash',
        expiresAt: new Date(Date.now() - 1000), // expired
        usedAt: null,
        createdAt: new Date(),
      });

      const result = await service.resetPassword('raw-token', 'newPassword123');
      expect(result).toBe(false);
    });

    it('should return false for already used token', async () => {
      (prisma.passwordResetToken.findUnique as jest.Mock).mockResolvedValue({
        id: 'token-1',
        customerId: 'cust-1',
        tokenHash: 'hash',
        expiresAt: new Date(Date.now() + 3_600_000),
        usedAt: new Date(), // already used
        createdAt: new Date(),
      });

      const result = await service.resetPassword('raw-token', 'newPassword123');
      expect(result).toBe(false);
    });
  });
});
