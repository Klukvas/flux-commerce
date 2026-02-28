import { JwtService } from '@nestjs/jwt';
import { TokenService } from './token.service';
import { PrismaService } from '../../../common/database/prisma.service';
import { AppConfigService } from '../../../common/config/config.service';
import type { JwtPayload } from '../types/jwt-payload.type';

describe('TokenService', () => {
  let service: TokenService;
  let jwtService: jest.Mocked<JwtService>;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(() => {
    jwtService = {
      sign: jest.fn().mockReturnValue('signed-token'),
      verify: jest.fn().mockReturnValue({ sub: 'user-1', type: 'customer' }),
    } as unknown as jest.Mocked<JwtService>;

    prisma = {
      customerSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      adminSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    const mockConfig = {
      get: jest.fn().mockImplementation((key: string) => {
        const values: Record<string, string> = {
          ADMIN_JWT_ACCESS_EXPIRES_IN: '10m',
          JWT_REFRESH_EXPIRES_IN: '7d',
        };
        return values[key];
      }),
    } as unknown as AppConfigService;

    service = new TokenService(jwtService, prisma, mockConfig);
  });

  describe('signAccessToken', () => {
    it('should sign a customer access token', () => {
      const payload: JwtPayload = { sub: 'customer-1', type: 'customer' };
      const token = service.signAccessToken(payload);
      expect(token).toBe('signed-token');
      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'customer-1', type: 'customer' }),
        undefined,
      );
    });

    it('should sign an admin access token with custom expiry', () => {
      const payload: JwtPayload = {
        sub: 'admin-1',
        type: 'admin',
        roles: ['superadmin'],
        permissions: ['catalog:read'],
      };
      service.signAccessToken(payload);
      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'admin-1', type: 'admin' }),
        expect.objectContaining({ expiresIn: '10m' }),
      );
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify and decode a token', () => {
      const result = service.verifyAccessToken('some-token');
      expect(result).toEqual({
        sub: 'user-1',
        type: 'customer',
        roles: undefined,
        permissions: undefined,
      });
      expect(jwtService.verify).toHaveBeenCalledWith('some-token');
    });

    it('should propagate errors from JwtService', () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });
      expect(() => service.verifyAccessToken('expired-token')).toThrow('jwt expired');
    });
  });

  describe('generateRefreshToken', () => {
    it('should generate a hex string of 64 characters', () => {
      const token = service.generateRefreshToken();
      expect(token).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should generate unique tokens', () => {
      const t1 = service.generateRefreshToken();
      const t2 = service.generateRefreshToken();
      expect(t1).not.toBe(t2);
    });
  });

  describe('hashRefreshToken', () => {
    it('should produce a deterministic SHA-256 hash', () => {
      const hash1 = service.hashRefreshToken('test-token');
      const hash2 = service.hashRefreshToken('test-token');
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    });

    it('should produce different hashes for different inputs', () => {
      const h1 = service.hashRefreshToken('token-a');
      const h2 = service.hashRefreshToken('token-b');
      expect(h1).not.toBe(h2);
    });
  });

  describe('createCustomerSession', () => {
    it('should store hashed token in DB', async () => {
      const mockSession = { id: 'session-1', customerId: 'cust-1' };
      (prisma.customerSession.create as jest.Mock).mockResolvedValue(mockSession);

      const result = await service.createCustomerSession(
        'cust-1',
        'raw-token',
        'Chrome',
        '127.0.0.1',
      );
      expect(result).toEqual(mockSession);

      const call = (prisma.customerSession.create as jest.Mock).mock.calls[0][0];
      expect(call.data.customerId).toBe('cust-1');
      expect(call.data.refreshToken).not.toBe('raw-token'); // should be hashed
      expect(call.data.refreshToken).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe('revokeAllCustomerSessions', () => {
    it('should revoke all active sessions', async () => {
      await service.revokeAllCustomerSessions('cust-1');
      expect(prisma.customerSession.updateMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('getRefreshExpirationMs', () => {
    it('should return the parsed refresh expiration in milliseconds', () => {
      // Config returns '7d', which should be 7 * 86_400_000
      const result = service.getRefreshExpirationMs();
      expect(result).toBe(7 * 86_400_000);
    });
  });

  describe('createAdminSession', () => {
    it('should store hashed token in DB for admin session', async () => {
      const mockSession = { id: 'session-a1', adminUserId: 'admin-1' };
      (prisma.adminSession.create as jest.Mock).mockResolvedValue(mockSession);

      const result = await service.createAdminSession(
        'admin-1',
        'raw-token',
        'Firefox',
        '10.0.0.1',
      );
      expect(result).toEqual(mockSession);

      const call = (prisma.adminSession.create as jest.Mock).mock.calls[0][0];
      expect(call.data.adminUserId).toBe('admin-1');
      expect(call.data.refreshToken).not.toBe('raw-token');
      expect(call.data.refreshToken).toMatch(/^[a-f0-9]{64}$/);
      expect(call.data.deviceInfo).toBe('Firefox');
      expect(call.data.ipAddress).toBe('10.0.0.1');
      expect(call.data.expiresAt).toBeInstanceOf(Date);
    });
  });

  describe('rotateCustomerRefreshToken', () => {
    const validSession = {
      id: 'session-1',
      customerId: 'cust-1',
      refreshToken: 'old-hash',
      expiresAt: new Date(Date.now() + 3_600_000),
      revokedAt: null,
    };

    it('should rotate token: revoke old and create new in a transaction', async () => {
      (prisma.customerSession.findUnique as jest.Mock).mockResolvedValue(validSession);

      const newSession = { id: 'session-2', customerId: 'cust-1' };
      (prisma as any).$transaction = jest.fn().mockResolvedValue([{}, newSession]);

      const result = await service.rotateCustomerRefreshToken(
        'old-hash',
        'new-raw-token',
        'Chrome',
        '127.0.0.1',
      );

      expect(result).toEqual(newSession);
      expect((prisma as any).$transaction).toHaveBeenCalledTimes(1);
    });

    it('should return null when session is not found', async () => {
      (prisma.customerSession.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.rotateCustomerRefreshToken(
        'nonexistent-hash',
        'new-token',
        null,
        null,
      );

      expect(result).toBeNull();
    });

    it('should return null when session is expired', async () => {
      const expiredSession = {
        ...validSession,
        expiresAt: new Date(Date.now() - 1000),
      };
      (prisma.customerSession.findUnique as jest.Mock).mockResolvedValue(expiredSession);

      const result = await service.rotateCustomerRefreshToken('old-hash', 'new-token', null, null);

      expect(result).toBeNull();
    });

    it('should detect reuse of revoked token and revoke all sessions', async () => {
      const revokedSession = {
        ...validSession,
        revokedAt: new Date(),
      };
      (prisma.customerSession.findUnique as jest.Mock).mockResolvedValue(revokedSession);
      (prisma.customerSession.updateMany as jest.Mock).mockResolvedValue({ count: 3 });

      const result = await service.rotateCustomerRefreshToken('old-hash', 'new-token', null, null);

      expect(result).toBeNull();
      expect(prisma.customerSession.updateMany).toHaveBeenCalledWith({
        where: { customerId: 'cust-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('rotateAdminRefreshToken', () => {
    const validSession = {
      id: 'admin-session-1',
      adminUserId: 'admin-1',
      refreshToken: 'old-hash',
      expiresAt: new Date(Date.now() + 3_600_000),
      revokedAt: null,
    };

    it('should rotate admin token: revoke old and create new in a transaction', async () => {
      (prisma.adminSession.findUnique as jest.Mock).mockResolvedValue(validSession);

      const newSession = { id: 'admin-session-2', adminUserId: 'admin-1' };
      (prisma as any).$transaction = jest.fn().mockResolvedValue([{}, newSession]);

      const result = await service.rotateAdminRefreshToken(
        'old-hash',
        'new-raw-token',
        'Firefox',
        '10.0.0.1',
      );

      expect(result).toEqual(newSession);
      expect((prisma as any).$transaction).toHaveBeenCalledTimes(1);
    });

    it('should return null when admin session is not found', async () => {
      (prisma.adminSession.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.rotateAdminRefreshToken('nonexistent', 'new-token', null, null);

      expect(result).toBeNull();
    });

    it('should return null when admin session is expired', async () => {
      const expiredSession = {
        ...validSession,
        expiresAt: new Date(Date.now() - 1000),
      };
      (prisma.adminSession.findUnique as jest.Mock).mockResolvedValue(expiredSession);

      const result = await service.rotateAdminRefreshToken('old-hash', 'new-token', null, null);

      expect(result).toBeNull();
    });

    it('should detect reuse of revoked admin token and revoke all sessions', async () => {
      const revokedSession = {
        ...validSession,
        revokedAt: new Date(),
      };
      (prisma.adminSession.findUnique as jest.Mock).mockResolvedValue(revokedSession);
      (prisma.adminSession.updateMany as jest.Mock).mockResolvedValue({ count: 2 });

      const result = await service.rotateAdminRefreshToken('old-hash', 'new-token', null, null);

      expect(result).toBeNull();
      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { adminUserId: 'admin-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('revokeCustomerSession', () => {
    it('should revoke a single customer session by token hash', async () => {
      (prisma.customerSession.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.revokeCustomerSession('token-hash-123');

      expect(prisma.customerSession.updateMany).toHaveBeenCalledWith({
        where: { refreshToken: 'token-hash-123', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('revokeAdminSession', () => {
    it('should revoke a single admin session by token hash', async () => {
      (prisma.adminSession.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      await service.revokeAdminSession('admin-token-hash');

      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { refreshToken: 'admin-token-hash', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('revokeAllAdminSessions', () => {
    it('should revoke all active admin sessions', async () => {
      (prisma.adminSession.updateMany as jest.Mock).mockResolvedValue({ count: 3 });

      await service.revokeAllAdminSessions('admin-1');

      expect(prisma.adminSession.updateMany).toHaveBeenCalledWith({
        where: { adminUserId: 'admin-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
