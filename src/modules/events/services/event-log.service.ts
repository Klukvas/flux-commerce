import { Injectable } from '@nestjs/common';
import type { EventLog, Prisma } from '@prisma/client';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { encodeCursor, decodeCursor } from '../../../common/graphql/cursor-page-info.type.js';

export interface CreateEventLogData {
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly actorType?: string;
  readonly actorId?: string;
  readonly payload: Record<string, unknown>;
}

export interface PaginatedEventLogs {
  readonly logs: EventLog[];
  readonly totalCount: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly startCursor: string | null;
  readonly endCursor: string | null;
}

@Injectable()
export class EventLogService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateEventLogData): Promise<EventLog> {
    return this.prisma.eventLog.create({
      data: {
        eventType: data.eventType,
        aggregateType: data.aggregateType,
        aggregateId: data.aggregateId,
        actorType: data.actorType,
        actorId: data.actorId,
        payload: data.payload as Prisma.InputJsonValue,
      },
    });
  }

  async list(
    first: number = 20,
    after?: string,
    eventType?: string,
    aggregateType?: string,
    aggregateId?: string,
  ): Promise<PaginatedEventLogs> {
    const where: Prisma.EventLogWhereInput = {};
    if (eventType) where.eventType = eventType;
    if (aggregateType) where.aggregateType = aggregateType;
    if (aggregateId) where.aggregateId = aggregateId;

    const totalCount = await this.prisma.eventLog.count({ where });

    let cursor: { id: string } | undefined;
    if (after) {
      cursor = { id: decodeCursor(after) };
    }

    const logs = await this.prisma.eventLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: first + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
    });

    const hasNextPage = logs.length > first;
    const pageLogs = hasNextPage ? logs.slice(0, first) : logs;

    return {
      logs: pageLogs,
      totalCount,
      hasNextPage,
      hasPreviousPage: !!after,
      startCursor: pageLogs.length > 0 ? encodeCursor(pageLogs[0].id) : null,
      endCursor: pageLogs.length > 0 ? encodeCursor(pageLogs[pageLogs.length - 1].id) : null,
    };
  }
}
