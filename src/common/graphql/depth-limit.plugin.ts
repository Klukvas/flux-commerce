import { type ApolloServerPlugin } from '@apollo/server';
import { GraphQLError, type DocumentNode, Kind, type FieldNode } from 'graphql';
import { Logger } from '@nestjs/common';

const MAX_DEPTH = 10;

function calculateDepth(node: FieldNode, depth: number): number {
  if (!node.selectionSet) {
    return depth;
  }

  const fieldSelections = node.selectionSet.selections.filter(
    (sel): sel is FieldNode => sel.kind === Kind.FIELD,
  );

  if (fieldSelections.length === 0) {
    return depth;
  }

  return Math.max(...fieldSelections.map((field) => calculateDepth(field, depth + 1)));
}

function getQueryDepth(document: DocumentNode): number {
  let maxDepth = 0;

  for (const definition of document.definitions) {
    if (definition.kind !== Kind.OPERATION_DEFINITION) {
      continue;
    }

    for (const selection of definition.selectionSet.selections) {
      if (selection.kind === Kind.FIELD) {
        const depth = calculateDepth(selection, 1);
        maxDepth = Math.max(maxDepth, depth);
      }
    }
  }

  return maxDepth;
}

export function createDepthLimitPlugin(): ApolloServerPlugin {
  const logger = new Logger('DepthLimitPlugin');

  return {
    // eslint-disable-next-line @typescript-eslint/require-await
    async requestDidStart() {
      return {
        // eslint-disable-next-line @typescript-eslint/require-await
        async didResolveOperation({ document }) {
          const depth = getQueryDepth(document);

          if (depth > MAX_DEPTH) {
            throw new GraphQLError(`Query too deep: ${depth}. Maximum allowed: ${MAX_DEPTH}`);
          }

          logger.debug(`Query depth: ${depth}`);
        },
      };
    },
  };
}
