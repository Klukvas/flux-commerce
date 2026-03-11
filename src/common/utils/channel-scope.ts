import { ForbiddenException } from '@nestjs/common';

/**
 * Returns the effective channel ID for data scoping.
 * - Seller admin → always their own salesChannelId (from JWT)
 * - Superadmin → optionally the header channel, or null (= all channels)
 */
export function getEffectiveChannelId(
  user?: { salesChannelId?: string | null },
  headerChannelId?: string,
): string | undefined {
  // Seller admin is always scoped to their own channel
  if (user?.salesChannelId) {
    return user.salesChannelId;
  }
  // Superadmin can optionally scope to a specific channel via header
  return headerChannelId;
}

/**
 * Asserts that a seller admin owns the resource's channel.
 * No-op for superadmins (salesChannelId = null/undefined).
 */
export function assertChannelOwnership(
  userChannelId: string | null | undefined,
  resourceChannelId: string | null | undefined,
): void {
  // Superadmin — no restriction
  if (!userChannelId) return;

  // Resource has no channel — not accessible to seller
  if (!resourceChannelId) {
    throw new ForbiddenException('Access denied: resource is not assigned to any channel');
  }

  if (userChannelId !== resourceChannelId) {
    throw new ForbiddenException('Access denied: resource belongs to a different channel');
  }
}
