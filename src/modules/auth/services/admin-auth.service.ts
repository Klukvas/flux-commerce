import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import type { JwtPayload } from '../types/jwt-payload.type.js';
import type { AdminUser } from '@prisma/client';

export interface AdminLoginInput {
  readonly email: string;
  readonly password: string;
}

export interface AdminAuthResult {
  readonly admin: AdminUser;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly roles: readonly string[];
  readonly permissions: readonly string[];
}

export interface AdminTokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
}

@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async login(
    input: AdminLoginInput,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AdminAuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const admin = await this.prisma.adminUser.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!admin) {
      throw new AdminAuthError('Invalid email or password');
    }

    if (admin.status !== 'ACTIVE') {
      throw new AdminAuthError(`Account is not active (status: ${admin.status})`);
    }

    const valid = await this.passwordService.verify(input.password, admin.passwordHash);
    if (!valid) {
      throw new AdminAuthError('Invalid email or password');
    }

    const roles = admin.roles.map((r) => r.role.name);
    const permissions = [
      ...new Set(admin.roles.flatMap((r) => r.role.permissions.map((rp) => rp.permission.key))),
    ];

    const refreshToken = this.tokenService.generateRefreshToken();
    await this.tokenService.createAdminSession(admin.id, refreshToken, deviceInfo, ip);

    const payload: JwtPayload = {
      sub: admin.id,
      type: 'admin',
      roles,
      permissions,
      salesChannelId: admin.salesChannelId ?? null,
    };
    const accessToken = this.tokenService.signAccessToken(payload);

    return { admin, accessToken, refreshToken, roles, permissions };
  }

  async refreshToken(
    currentRefreshToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AdminTokenPair | null> {
    const oldTokenHash = this.tokenService.hashRefreshToken(currentRefreshToken);
    const newRefreshToken = this.tokenService.generateRefreshToken();

    const session = await this.tokenService.rotateAdminRefreshToken(
      oldTokenHash,
      newRefreshToken,
      deviceInfo,
      ip,
    );

    if (!session) {
      return null;
    }

    // Verify account is still active before issuing new tokens
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: session.adminUserId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!admin || admin.status !== 'ACTIVE' || admin.deletedAt) {
      await this.tokenService.revokeAllAdminSessions(session.adminUserId);
      return null;
    }

    const roles = admin.roles.map((r) => r.role.name);
    const permissions = [
      ...new Set(admin.roles.flatMap((r) => r.role.permissions.map((rp) => rp.permission.key))),
    ];

    const payload: JwtPayload = {
      sub: admin.id,
      type: 'admin',
      roles,
      permissions,
      salesChannelId: admin.salesChannelId ?? null,
    };
    const accessToken = this.tokenService.signAccessToken(payload);

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.tokenService.revokeAdminSession(tokenHash);
  }
}

export class AdminAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdminAuthError';
  }
}
