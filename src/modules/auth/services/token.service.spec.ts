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
});
