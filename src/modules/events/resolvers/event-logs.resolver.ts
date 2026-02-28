import { Resolver, Query, Args } from '@nestjs/graphql';
import { Roles } from '../../../common/decorators/roles.decorator.js';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type.js';
import { EventLogModel, EventLogConnection } from '../models/event-log.model.js';
import { ListEventLogsInput } from '../dto/list-event-logs.input.js';
import { EventLogService } from '../services/event-log.service.js';

@Resolver(() => EventLogModel)
export class EventLogsResolver {
  constructor(private readonly eventLogService: EventLogService) {}

  @Roles('admin', 'superadmin')
  @Query(() => EventLogConnection)
  async eventLogs(@Args('input') input: ListEventLogsInput): Promise<EventLogConnection> {
    const clampedFirst = Math.min(input.first ?? 20, 100);
    const result = await this.eventLogService.list(
      clampedFirst,
      input.after,
      input.eventType,
      input.aggregateType,
      input.aggregateId,
    );

    return {
      edges: result.logs.map((log) => ({
        node: log as unknown as EventLogModel,
        cursor: encodeCursor(log.id),
      })),
      pageInfo: {
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        startCursor: result.startCursor,
        endCursor: result.endCursor,
      },
      totalCount: result.totalCount,
    };
  }
}
