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
