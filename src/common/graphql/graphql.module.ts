import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { AppConfigService } from '../config/config.service.js';
import { customScalars } from './scalars.js';
import { createDepthLimitPlugin } from './depth-limit.plugin.js';
import { createComplexityPlugin } from './complexity.plugin.js';

@Module({
  imports: [
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        autoSchemaFile: true,
        sortSchema: true,
        playground: config.isDevelopment,
        introspection: config.isDevelopment,
        context: ({ req, res }: { req: unknown; res: unknown }) => ({ req, res }),
        resolvers: customScalars,
        plugins: [createDepthLimitPlugin(), createComplexityPlugin()],
        formatError: (error) => {
          const originalError = error.extensions?.originalError as
            | { message?: string; statusCode?: number }
            | undefined;

          return {
            message: error.message,
            code: (error.extensions?.['code'] as string) ?? 'INTERNAL_SERVER_ERROR',
            statusCode: originalError?.statusCode ?? 500,
            ...(config.isDevelopment && { path: error.path }),
          };
        },
      }),
    }),
  ],
})
export class AppGraphQLModule {}
