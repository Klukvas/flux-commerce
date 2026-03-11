import { Injectable, Logger } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { AppConfigService } from '../../../common/config/config.service.js';
import type { JwtPayload } from '../types/jwt-payload.type.js';
import type { CustomerSession, AdminSession } from '@prisma/client';

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly adminAccessExpiresIn: string;
  private readonly refreshExpirationMs: number;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {
    this.adminAccessExpiresIn = config.get('ADMIN_JWT_ACCESS_EXPIRES_IN');
    this.refreshExpirationMs = this.parseExpiration(config.get('JWT_REFRESH_EXPIRES_IN'));
  }

  /** Duration of refresh token validity in milliseconds. Used for cookie maxAge. */
  getRefreshExpirationMs(): number {
    return this.refreshExpirationMs;
  }

  signAccessToken(payload: JwtPayload): string {
    const jwtPayload: Record<string, unknown> = {
      sub: payload.sub,
      type: payload.type,
      roles: payload.roles,
      permissions: payload.permissions,
    };
    if (payload.salesChannelId !== undefined) {
      jwtPayload['salesChannelId'] = payload.salesChannelId;
    }
    const options: JwtSignOptions | undefined =
      payload.type === 'admin'
        ? ({ expiresIn: this.adminAccessExpiresIn } as JwtSignOptions)
        : undefined;
    return this.jwt.sign(jwtPayload, options);
  }

  verifyAccessToken(token: string): JwtPayload {
    const decoded = this.jwt.verify<{
      sub: string;
      type: 'customer' | 'admin';
      roles?: string[];
      permissions?: string[];
      salesChannelId?: string | null;
    }>(token);
    return {
      sub: decoded.sub,
      type: decoded.type,
      roles: decoded.roles,
      permissions: decoded.permissions,
      salesChannelId: decoded.salesChannelId,
    };
  }

  generateRefreshToken(): string {
    return randomBytes(32).toString('hex');
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async createCustomerSession(
    customerId: string,
    refreshToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<CustomerSession> {
    const tokenHash = this.hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpirationMs);

    return this.prisma.customerSession.create({
      data: {
        customerId,
        refreshToken: tokenHash,
        deviceInfo,
        ipAddress: ip,
        expiresAt,
      },
    });
  }

  async createAdminSession(
    adminUserId: string,
    refreshToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AdminSession> {
    const tokenHash = this.hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpirationMs);

    return this.prisma.adminSession.create({
      data: {
        adminUserId,
        refreshToken: tokenHash,
        deviceInfo,
        ipAddress: ip,
        expiresAt,
      },
    });
  }

  async rotateCustomerRefreshToken(
    oldTokenHash: string,
    newToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<CustomerSession | null> {
    const session = await this.prisma.customerSession.findUnique({
      where: { refreshToken: oldTokenHash },
    });

    if (!session || session.expiresAt < new Date()) {
      return null;
    }

    // Reuse detection: already-revoked token means compromise
    if (session.revokedAt) {
      this.logger.warn(`Refresh token reuse detected for customer ${session.customerId}`);
      await this.revokeAllCustomerSessions(session.customerId);
      return null;
    }

    const newTokenHash = this.hashRefreshToken(newToken);
    const expiresAt = new Date(Date.now() + this.refreshExpirationMs);

    // Atomic: revoke old + create new in a single transaction
    const [, newSession] = await this.prisma.$transaction([
      this.prisma.customerSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.customerSession.create({
        data: {
          customerId: session.customerId,
          refreshToken: newTokenHash,
          deviceInfo,
          ipAddress: ip,
          expiresAt,
        },
      }),
    ]);

    return newSession;
  }

  async rotateAdminRefreshToken(
    oldTokenHash: string,
    newToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AdminSession | null> {
    const session = await this.prisma.adminSession.findUnique({
      where: { refreshToken: oldTokenHash },
    });

    if (!session || session.expiresAt < new Date()) {
      return null;
    }

    // Reuse detection: already-revoked token means compromise
    if (session.revokedAt) {
      this.logger.warn(`Refresh token reuse detected for admin ${session.adminUserId}`);
      await this.revokeAllAdminSessions(session.adminUserId);
      return null;
    }

    const newTokenHash = this.hashRefreshToken(newToken);
    const expiresAt = new Date(Date.now() + this.refreshExpirationMs);

    // Atomic: revoke old + create new in a single transaction
    const [, newSession] = await this.prisma.$transaction([
      this.prisma.adminSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.adminSession.create({
        data: {
          adminUserId: session.adminUserId,
          refreshToken: newTokenHash,
          deviceInfo,
          ipAddress: ip,
          expiresAt,
        },
      }),
    ]);

    return newSession;
  }

  async revokeCustomerSession(tokenHash: string): Promise<void> {
    await this.prisma.customerSession.updateMany({
      where: { refreshToken: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAdminSession(tokenHash: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { refreshToken: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllCustomerSessions(customerId: string): Promise<void> {
    await this.prisma.customerSession.updateMany({
      where: { customerId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllAdminSessions(adminUserId: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { adminUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private parseExpiration(value: string): number {
    const match = value.match(/^(\d+)([smhd])$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000;

    const num = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
    return num * (multipliers[unit] ?? 86_400_000);
  }
}
