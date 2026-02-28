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
});
