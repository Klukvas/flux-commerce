export interface JwtPayload {
  readonly sub: string;
  readonly type: 'customer' | 'admin';
  readonly roles?: readonly string[];
  readonly permissions?: readonly string[];
  readonly salesChannelId?: string | null;
}

export interface AuthenticatedUser {
  readonly id: string;
  readonly type: 'customer' | 'admin';
  readonly roles: readonly string[];
  readonly permissions: readonly string[];
  readonly salesChannelId?: string | null;
}
