import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType()
export class CursorPageInfo {
  @Field(() => Boolean)
  hasNextPage!: boolean;

  @Field(() => Boolean)
  hasPreviousPage!: boolean;

  @Field(() => String, { nullable: true })
  startCursor?: string | null;

  @Field(() => String, { nullable: true })
  endCursor?: string | null;
}

export function encodeCursor(id: string): string {
  return Buffer.from(`id:${id}`).toString('base64');
}

export function decodeCursor(cursor: string): string {
  const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
  const prefix = 'id:';
  if (!decoded.startsWith(prefix)) {
    throw new Error('Invalid cursor format');
  }
  return decoded.slice(prefix.length);
}

export interface CompositeCursor {
  readonly id: string;
  readonly sortField: string;
  readonly sortValue: string;
}

export function encodeCompositeCursor(id: string, sortField: string, sortValue: string): string {
  return Buffer.from(JSON.stringify({ id, sortField, sortValue })).toString('base64');
}

export function decodeCompositeCursor(cursor: string): CompositeCursor {
  const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
  try {
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    if (typeof parsed.id === 'string' && typeof parsed.sortField === 'string' && typeof parsed.sortValue === 'string') {
      return { id: parsed.id, sortField: parsed.sortField, sortValue: parsed.sortValue };
    }
  } catch {
    // Fall through to legacy id-only cursor
  }

  // Backward-compatible: support legacy id-only cursors
  const prefix = 'id:';
  if (decoded.startsWith(prefix)) {
    return { id: decoded.slice(prefix.length), sortField: 'id', sortValue: '' };
  }

  throw new Error('Invalid cursor format');
}
