import { type ApolloServerPlugin } from '@apollo/server';
import { GraphQLError } from 'graphql';
import { getComplexity, simpleEstimator, fieldExtensionsEstimator } from 'graphql-query-complexity';
import type { GraphQLSchema } from 'graphql';
import { Logger } from '@nestjs/common';

const MAX_COMPLEXITY = 1000;

export function createComplexityPlugin(schema: GraphQLSchema): ApolloServerPlugin {
  const logger = new Logger('ComplexityPlugin');

  return {
    // eslint-disable-next-line @typescript-eslint/require-await
    async requestDidStart() {
      return {
        // eslint-disable-next-line @typescript-eslint/require-await
        async didResolveOperation({ request, document }) {
          const complexity = getComplexity({
            schema,
            operationName: request.operationName ?? undefined,
            query: document,
            variables: request.variables ?? {},
            estimators: [fieldExtensionsEstimator(), simpleEstimator({ defaultComplexity: 1 })],
          });

          if (complexity > MAX_COMPLEXITY) {
            throw new GraphQLError(
              `Query too complex: ${complexity}. Maximum allowed: ${MAX_COMPLEXITY}`,
            );
          }

          logger.debug(`Query complexity: ${complexity}`);
        },
      };
    },
  };
}
