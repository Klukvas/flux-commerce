import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import { PASSWORD_RESET_TTL_MS } from '../constants/auth.constants.js';
import type { JwtPayload } from '../types/jwt-payload.type.js';
import type { Customer } from '@prisma/client';

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface AuthResult {
  readonly customer: Customer;
  readonly accessToken: string;
  readonly refreshToken: string;
}

export interface TokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
}

@Injectable()
export class CustomerAuthService {
  private readonly logger = new Logger(CustomerAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly events: EventEmitter2,
  ) {}

  async register(
    input: RegisterInput,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await this.prisma.customer.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
    });

    if (existing) {
      throw new CustomerAuthError('Email already registered');
    }

    const passwordHash = await this.passwordService.hash(input.password);

    let customer: Customer;
    try {
      customer = await this.prisma.customer.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
        },
      });
    } catch (error: unknown) {
      // Handle race condition: concurrent registration with same email
      if (isPrismaUniqueConstraintError(error)) {
        throw new CustomerAuthError('Email already registered');
      }
      throw error;
    }

    const refreshToken = this.tokenService.generateRefreshToken();
    await this.tokenService.createCustomerSession(customer.id, refreshToken, deviceInfo, ip);

    const payload: JwtPayload = { sub: customer.id, type: 'customer' };
    const accessToken = this.tokenService.signAccessToken(payload);

    this.events.emit('customer.registered', { customerId: customer.id });

    return { customer, accessToken, refreshToken };
  }

  async login(
    input: LoginInput,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const customer = await this.prisma.customer.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
    });

    if (!customer) {
      throw new CustomerAuthError('Invalid email or password');
    }

    if (customer.status !== 'ACTIVE') {
      throw new CustomerAuthError('Account is not active');
    }

    const valid = await this.passwordService.verify(input.password, customer.passwordHash);
    if (!valid) {
      throw new CustomerAuthError('Invalid email or password');
    }

    const refreshToken = this.tokenService.generateRefreshToken();
    await this.tokenService.createCustomerSession(customer.id, refreshToken, deviceInfo, ip);

    const payload: JwtPayload = { sub: customer.id, type: 'customer' };
    const accessToken = this.tokenService.signAccessToken(payload);

    this.events.emit('customer.login', { customerId: customer.id });

    return { customer, accessToken, refreshToken };
  }

  async refreshToken(
    currentRefreshToken: string,
    deviceInfo: string | null,
    ip: string | null,
  ): Promise<TokenPair | null> {
    const oldTokenHash = this.tokenService.hashRefreshToken(currentRefreshToken);
    const newRefreshToken = this.tokenService.generateRefreshToken();

    const session = await this.tokenService.rotateCustomerRefreshToken(
      oldTokenHash,
      newRefreshToken,
      deviceInfo,
      ip,
    );

    if (!session) {
      return null;
    }

    // Verify account is still active before issuing new tokens
    const customer = await this.prisma.customer.findUnique({
      where: { id: session.customerId },
    });

    if (!customer || customer.status !== 'ACTIVE' || customer.deletedAt) {
      await this.tokenService.revokeAllCustomerSessions(session.customerId);
      return null;
    }

    const payload: JwtPayload = { sub: session.customerId, type: 'customer' };
    const accessToken = this.tokenService.signAccessToken(payload);

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.tokenService.revokeCustomerSession(tokenHash);
  }

  async requestPasswordReset(email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();

    const customer = await this.prisma.customer.findFirst({
      where: { email: normalizedEmail, deletedAt: null },
    });

    if (!customer) {
      return;
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.prisma.passwordResetToken.create({
      data: {
        customerId: customer.id,
        tokenHash,
        expiresAt,
      },
    });

    this.events.emit('password.reset.requested', {
      customerId: customer.id,
      email: customer.email,
      token,
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      return false;
    }

    const passwordHash = await this.passwordService.hash(newPassword);

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.customer.update({
        where: { id: resetToken.customerId },
        data: { passwordHash },
      }),
    ]);

    await this.tokenService.revokeAllCustomerSessions(resetToken.customerId);

    return true;
  }
}

export class CustomerAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CustomerAuthError';
  }
}

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === 'P2002'
  );
}
