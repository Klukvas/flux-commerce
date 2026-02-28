import { Catch, type ArgumentsHost, Logger } from '@nestjs/common';
import { GqlExceptionFilter, GqlArgumentsHost } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import { BusinessError } from './business.error.js';
import { AppConfigService } from '../config/config.service.js';

@Catch()
export class GraphQLExceptionFilter implements GqlExceptionFilter {
  private readonly logger = new Logger(GraphQLExceptionFilter.name);

  constructor(private readonly config: AppConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): GraphQLError {
    const gqlHost = GqlArgumentsHost.create(host);
    const info = gqlHost.getInfo();

    if (exception instanceof BusinessError) {
      return new GraphQLError(exception.message, {
        extensions: { code: exception.code },
      });
    }

    if (exception instanceof GraphQLError) {
      return exception;
    }

    this.logger.error(
      `Unhandled exception in ${info?.fieldName ?? 'unknown'}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    const message = this.config.isProduction
      ? 'Internal server error'
      : exception instanceof Error
        ? exception.message
        : 'Internal server error';

    return new GraphQLError(message, {
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  }
}
