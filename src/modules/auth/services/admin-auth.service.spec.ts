import { AdminAuthService, AdminAuthError } from './admin-auth.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { PrismaService } from '../../../common/database/prisma.service';

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  let prisma: jest.Mocked<PrismaService>;
  let passwordService: jest.Mocked<PasswordService>;
  let tokenService: jest.Mocked<TokenService>;

  const mockAdmin = {
    id: 'admin-1',
    email: 'admin@efluxcom.local',
    passwordHash: 'hashed-password',
    firstName: 'Admin',
    lastName: 'User',
    status: 'ACTIVE' as const,
    deletedAt: null,
    salesChannelId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    roles: [
      {
        adminUserId: 'admin-1',
        roleId: 'role-1',
        role: {
          id: 'role-1',
          name: 'superadmin',
          permissions: [
            {
              roleId: 'role-1',
              permissionId: 'perm-1',
              permission: { id: 'perm-1', key: 'catalog:read' },
            },
            {
              roleId: 'role-1',
              permissionId: 'perm-2',
              permission: { id: 'perm-2', key: 'catalog:write' },
            },
          ],
        },
      },
    ],
  };

  beforeEach(() => {
    prisma = {
      adminUser: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    passwordService = {
      hash: jest.fn().mockResolvedValue('hashed-password'),
      verify: jest.fn().mockResolvedValue(true),
    } as unknown as jest.Mocked<PasswordService>;

    tokenService = {
      generateRefreshToken: jest.fn().mockReturnValue('refresh-token'),
      hashRefreshToken: jest.fn().mockReturnValue('hashed-refresh-token'),
      signAccessToken: jest.fn().mockReturnValue('access-token'),
      createAdminSession: jest.fn().mockResolvedValue({ id: 'session-1' }),
      rotateAdminRefreshToken: jest.fn(),
      revokeAdminSession: jest.fn(),
    } as unknown as jest.Mocked<TokenService>;

    service = new AdminAuthService(prisma, passwordService, tokenService);
  });

  describe('login', () => {
    it('should authenticate admin and return tokens with roles/permissions', async () => {
      (prisma.adminUser.findFirst as jest.Mock).mockResolvedValue(mockAdmin);

      const result = await service.login(
        { email: 'admin@efluxcom.local', password: 'Admin123!' },
        'Chrome',
        '127.0.0.1',
      );

      expect(result.admin.id).toBe('admin-1');
      expect(result.accessToken).toBe('access-token');
      expect(result.roles).toEqual(['superadmin']);
      expect(result.permissions).toEqual(['catalog:read', 'catalog:write']);
      expect(tokenService.signAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 'admin-1',
          type: 'admin',
          roles: ['superadmin'],
          permissions: ['catalog:read', 'catalog:write'],
          salesChannelId: null,
        }),
      );
    });

    it('should include salesChannelId in JWT payload for seller admin', async () => {
      const sellerAdmin = { ...mockAdmin, salesChannelId: 'channel-a' };
      (prisma.adminUser.findFirst as jest.Mock).mockResolvedValue(sellerAdmin);

      await service.login(
        { email: 'seller@efluxcom.local', password: 'Admin123!' },
        'Chrome',
        '127.0.0.1',
      );

      expect(tokenService.signAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({
          salesChannelId: 'channel-a',
        }),
      );
    });

    it('should throw for wrong password', async () => {
      (prisma.adminUser.findFirst as jest.Mock).mockResolvedValue(mockAdmin);
      passwordService.verify.mockResolvedValue(false);

      await expect(
        service.login({ email: 'admin@efluxcom.local', password: 'wrong' }, null, null),
      ).rejects.toThrow(AdminAuthError);
    });

    it('should throw for non-existent admin', async () => {
      (prisma.adminUser.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'pass' }, null, null),
      ).rejects.toThrow(AdminAuthError);
    });

    it('should throw for disabled admin', async () => {
      (prisma.adminUser.findFirst as jest.Mock).mockResolvedValue({
        ...mockAdmin,
        status: 'DISABLED',
      });

      await expect(
        service.login({ email: 'admin@efluxcom.local', password: 'pass' }, null, null),
      ).rejects.toThrow('Account is not active');
    });
  });

  describe('logout', () => {
    it('should revoke session', async () => {
      await service.logout('refresh-token');
      expect(tokenService.revokeAdminSession).toHaveBeenCalledWith('hashed-refresh-token');
    });
  });

  describe('refreshToken', () => {
    it('should return new token pair when rotation succeeds and admin is active', async () => {
      const rotatedSession = { id: 'session-2', adminUserId: 'admin-1' };
      tokenService.rotateAdminRefreshToken.mockResolvedValue(rotatedSession as any);
      (prisma.adminUser.findUnique as jest.Mock).mockResolvedValue(mockAdmin);
      tokenService.generateRefreshToken.mockReturnValue('new-refresh-token');
      tokenService.signAccessToken.mockReturnValue('new-access-token');

      const result = await service.refreshToken('old-refresh-token', 'Chrome', '127.0.0.1');

      expect(result).not.toBeNull();
      expect(result!.accessToken).toBe('new-access-token');
      expect(result!.refreshToken).toBe('new-refresh-token');
      expect(tokenService.hashRefreshToken).toHaveBeenCalledWith('old-refresh-token');
      expect(tokenService.rotateAdminRefreshToken).toHaveBeenCalledWith(
        'hashed-refresh-token',
        'new-refresh-token',
        'Chrome',
        '127.0.0.1',
      );
      expect(tokenService.signAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 'admin-1',
          type: 'admin',
          roles: ['superadmin'],
          permissions: ['catalog:read', 'catalog:write'],
          salesChannelId: null,
        }),
      );
    });

    it('should include salesChannelId in JWT payload for seller admin on refresh', async () => {
      const sellerAdmin = { ...mockAdmin, salesChannelId: 'channel-a' };
      const rotatedSession = { id: 'session-2', adminUserId: 'admin-1' };
      tokenService.rotateAdminRefreshToken.mockResolvedValue(rotatedSession as any);
      (prisma.adminUser.findUnique as jest.Mock).mockResolvedValue(sellerAdmin);

      const result = await service.refreshToken('old-refresh-token', 'Chrome', '127.0.0.1');

      expect(result).not.toBeNull();
      expect(tokenService.signAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({
          salesChannelId: 'channel-a',
        }),
      );
    });

    it('should return null when rotation returns null (invalid or expired session)', async () => {
      tokenService.rotateAdminRefreshToken.mockResolvedValue(null);

      const result = await service.refreshToken('invalid-token', null, null);

      expect(result).toBeNull();
      expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
    });

    it('should return null and revoke all sessions when admin is not found', async () => {
      const rotatedSession = { id: 'session-2', adminUserId: 'admin-1' };
      tokenService.rotateAdminRefreshToken.mockResolvedValue(rotatedSession as any);
      (prisma.adminUser.findUnique as jest.Mock).mockResolvedValue(null);
      tokenService.revokeAllAdminSessions = jest.fn().mockResolvedValue(undefined);

      const result = await service.refreshToken('refresh-token', null, null);

      expect(result).toBeNull();
      expect(tokenService.revokeAllAdminSessions).toHaveBeenCalledWith('admin-1');
    });

    it('should return null and revoke all sessions when admin is not ACTIVE', async () => {
      const rotatedSession = { id: 'session-2', adminUserId: 'admin-1' };
      tokenService.rotateAdminRefreshToken.mockResolvedValue(rotatedSession as any);
      (prisma.adminUser.findUnique as jest.Mock).mockResolvedValue({
        ...mockAdmin,
        status: 'DISABLED',
      });
      tokenService.revokeAllAdminSessions = jest.fn().mockResolvedValue(undefined);

      const result = await service.refreshToken('refresh-token', null, null);

      expect(result).toBeNull();
      expect(tokenService.revokeAllAdminSessions).toHaveBeenCalledWith('admin-1');
    });

    it('should return null and revoke all sessions when admin is soft-deleted', async () => {
      const rotatedSession = { id: 'session-2', adminUserId: 'admin-1' };
      tokenService.rotateAdminRefreshToken.mockResolvedValue(rotatedSession as any);
      (prisma.adminUser.findUnique as jest.Mock).mockResolvedValue({
        ...mockAdmin,
        deletedAt: new Date(),
      });
      tokenService.revokeAllAdminSessions = jest.fn().mockResolvedValue(undefined);

      const result = await service.refreshToken('refresh-token', null, null);

      expect(result).toBeNull();
      expect(tokenService.revokeAllAdminSessions).toHaveBeenCalledWith('admin-1');
    });
  });
});
